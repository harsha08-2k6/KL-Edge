import asyncio
import sys
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
import pytest
from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import erp_scraper
import main


@pytest.fixture(autouse=True)
def clean_state():
    """Isolate in-memory caches and HTTP clients between tests."""
    erp_scraper.captcha_sessions_memory.clear()
    erp_scraper._working_url_cache.clear()
    main._l1_kv_cache.clear()
    yield
    asyncio.run(erp_scraper.close_all_http_clients())
    erp_scraper.captcha_sessions_memory.clear()
    erp_scraper._working_url_cache.clear()
    main._l1_kv_cache.clear()


def test_session_isolation_between_students():
    async def run():
        c1 = await erp_scraper.get_or_create_user_client("2300030001", {"PHPSESSID": "sess_a"})
        c2 = await erp_scraper.get_or_create_user_client("2300030002", {"PHPSESSID": "sess_b"})

        assert c1 is not c2
        assert erp_scraper.safe_get_cookie(c1.cookies, "PHPSESSID") == "sess_a"
        assert erp_scraper.safe_get_cookie(c2.cookies, "PHPSESSID") == "sess_b"

        # Mutating student A's cookies must not affect student B
        c1.cookies.set("PHPSESSID", "sess_a_mutated")
        assert erp_scraper.safe_get_cookie(c2.cookies, "PHPSESSID") == "sess_b"

        # Reusing student A returns the exact same pooled client
        c1_again = await erp_scraper.get_or_create_user_client("2300030001")
        assert c1_again is c1

    asyncio.run(run())


def test_http_client_cleanup_and_lru_eviction(monkeypatch):
    async def run():
        monkeypatch.setattr(erp_scraper, "MAX_HTTP_CLIENTS", 2)
        c1 = await erp_scraper.get_or_create_user_client("stu1", {"PHPSESSID": "1"})
        c2 = await erp_scraper.get_or_create_user_client("stu2", {"PHPSESSID": "2"})
        c3 = await erp_scraper.get_or_create_user_client("stu3", {"PHPSESSID": "3"})

        assert c1.is_closed is True
        assert c2.is_closed is False
        assert c3.is_closed is False

        await erp_scraper.close_all_http_clients()
        assert c2.is_closed is True
        assert c3.is_closed is True

    asyncio.run(run())


def test_valid_session_reuse_skips_verify_and_captcha():
    async def run():
        erp_scraper.save_user_erp_session("2300039999", {
            "is_logged_in": True,
            "cookies": {"PHPSESSID": "valid_cookie"},
            "session_id": "cap_1",
            "latest_csrf_token": "csrf_1",
        })

        with patch.object(erp_scraper, "verify_session", new=AsyncMock()) as mock_verify, \
             patch.object(erp_scraper, "create_captcha_session", new=AsyncMock()) as mock_cap:
            sess = await erp_scraper.perform_login({"erpId": "2300039999", "password": "secret"})
            assert sess._reused_from_cache is True
            assert erp_scraper.safe_get_cookie(sess.cookies, "PHPSESSID") == "valid_cookie"
            mock_verify.assert_not_called()
            mock_cap.assert_not_called()

    asyncio.run(run())


def test_concurrent_same_student_login_single_flight():
    async def run():
        erp_scraper.clear_user_erp_session("2300031111")
        login_calls = 0

        async def fake_create_captcha():
            sid = "cap_sf_1"
            erp_scraper.save_captcha_session(sid, {
                "cookies": {"PHPSESSID": "init"},
                "login_html": "<form action='/login'><input type='hidden' name='_csrf' value='t1'/></form>",
                "created_at": 9999999999.0,
                "is_logged_in": False,
                "dashboard_html": "",
            })
            return {"sessionId": sid, "image": "", "expiresAt": ""}

        async def fake_refresh(session):
            return "ABCD", "<form action='/login'><input type='hidden' name='_csrf' value='t1'/></form>"

        async def fake_submit(session, form, data, referer):
            nonlocal login_calls
            login_calls += 1
            await asyncio.sleep(0.05)
            session.cookies.set("PHPSESSID", "authed_sf")
            return httpx.Response(200, text="<html><body>Dashboard</body></html>", request=httpx.Request("POST", "https://erp.test/login"))

        with patch.object(erp_scraper, "create_captcha_session", side_effect=fake_create_captcha), \
             patch.object(erp_scraper, "refresh_login_captcha", side_effect=fake_refresh), \
             patch.object(erp_scraper, "prepare_login_stakeholder", new=AsyncMock()), \
             patch.object(erp_scraper, "submit_form", side_effect=fake_submit):
            results = await asyncio.gather(
                erp_scraper.perform_login({"erpId": "2300031111", "password": "pw"}),
                erp_scraper.perform_login({"erpId": "2300031111", "password": "pw"}),
                erp_scraper.perform_login({"erpId": "2300031111", "password": "pw"}),
            )
            assert login_calls == 1
            assert all(erp_scraper.safe_get_cookie(s.cookies, "PHPSESSID") == "authed_sf" for s in results)

    asyncio.run(run())


def test_concurrent_different_students_do_not_collide():
    async def run():
        erp_scraper.save_user_erp_session("stu_A", {"is_logged_in": True, "cookies": {"PHPSESSID": "tok_A"}})
        erp_scraper.save_user_erp_session("stu_B", {"is_logged_in": True, "cookies": {"PHPSESSID": "tok_B"}})

        s_a, s_b = await asyncio.gather(
            erp_scraper.perform_login({"erpId": "stu_A", "password": "p1"}),
            erp_scraper.perform_login({"erpId": "stu_B", "password": "p2"}),
        )
        assert erp_scraper.safe_get_cookie(s_a.cookies, "PHPSESSID") == "tok_A"
        assert erp_scraper.safe_get_cookie(s_b.cookies, "PHPSESSID") == "tok_B"

    asyncio.run(run())


def test_expired_session_triggers_single_retry():
    async def run():
        erp_scraper.save_user_erp_session("stu_exp", {"is_logged_in": True, "cookies": {"PHPSESSID": "stale"}})
        attempts = 0

        async def fake_run_full_sync(payload):
            nonlocal attempts
            attempts += 1
            if attempts == 1:
                raise erp_scraper.AppError("ERP session expired. Please re-authenticate.", 410)
            return {"syncStatus": "LIVE_SYNCED", "attendance": [{"subject": "OS"}], "timings": {}}

        with patch.object(main, "run_full_sync", side_effect=fake_run_full_sync):
            req = main.SyncRequest(
                erpId="stu_exp",
                password="pw",
                academicYear="2025-2026",
                semesterId="Even Sem",
            )
            res = await main.sync_attendance_route(req)
            assert attempts == 2
            assert res["syncStatus"] == "LIVE_SYNCED"

    asyncio.run(run())


def test_unified_sync_partial_failure_and_cached_fallback():
    async def run():
        main.set_cached_timetable("stu_p", "2025-2026", "Even Sem", {
            "grid": [{"day": "Mon", "slots": []}],
            "mappings": [],
            "refreshedAt": "2026-12-28T00:00:00Z",
        })
        mock_client = await erp_scraper.get_or_create_user_client("stu_p", {"PHPSESSID": "ok"})

        async def fake_att(payload, session=None):
            return [{"courseCode": "23CS101", "subject": "OS", "L": 90}]

        async def fake_tt(payload, session=None):
            raise erp_scraper.AppError("Timetable timeout", 502)

        with patch.object(main, "perform_login", new=AsyncMock(return_value=mock_client)), \
             patch.object(main, "get_menu_data", new=AsyncMock(return_value={})), \
             patch.object(main, "sync_attendance", side_effect=fake_att), \
             patch.object(main, "sync_timetable", side_effect=fake_tt), \
             patch.object(main, "sync_seating_plan", new=AsyncMock(return_value=[])), \
             patch.object(main, "sync_cgpa", new=AsyncMock(return_value={"value": 9.1, "subjects": [], "semesters": []})):
            res = await main.run_full_sync({
                "erpId": "stu_p",
                "password": "pw",
                "academicYear": "2025-2026",
                "semesterId": "Even Sem",
                "forceRefresh": True,
                "modules": ["attendance", "timetable", "seatingPlan", "cgpa"],
            })
            assert res["syncStatus"] == "PARTIAL"
            assert res["featureStatus"]["attendance"]["status"] == "success"
            assert res["featureStatus"]["timetable"]["status"] == "failed"
            assert res["featureStatus"]["timetable"]["fallbackCached"] is True
            assert len(res["timetable"]["grid"]) == 1

    asyncio.run(run())


def test_timetable_working_url_caching_and_invalidation():
    async def run():
        mock_client = await erp_scraper.get_or_create_user_client("stu_tt", {"PHPSESSID": "ok"})
        erp_scraper.cache_working_module_url("timetable", "2025-2026", "Even Sem", "https://erp.test/cached-tt")

        called_urls = []

        async def fake_fetch_tt(session, url, payload, csrf_token):
            called_urls.append(url)
            if url == "https://erp.test/cached-tt":
                raise RuntimeError("404 moved")
            return {"grid": [{"day": "Mon"}], "mappings": []}, "<table></table>"

        with patch.object(erp_scraper, "find_menu_link_by_keywords", new=AsyncMock(return_value="")), \
             patch.object(erp_scraper, "fetch_timetable_from_url", side_effect=fake_fetch_tt):
            res = await erp_scraper.sync_timetable(
                {"erpId": "stu_tt", "academicYear": "2025-2026", "semesterId": "Even Sem"},
                session=mock_client,
            )
            assert called_urls[0] == "https://erp.test/cached-tt"
            assert res["status"] == "ok"
            # Cached URL should have been updated to the new working URL
            new_cached = erp_scraper.get_working_module_url("timetable", "2025-2026", "Even Sem")
            assert new_cached["url"] == called_urls[1]

    asyncio.run(run())


def test_lxml_and_html_parser_equivalence():
    html = """
    <html><body><div class="student-daily-attendance-index">
    <table>
      <tr><th>Course Code</th><th>Course Desc</th><th>LTPS</th><th>Section</th><th>Total Conducted</th><th>Total Attended</th><th>Percentage</th></tr>
      <tr><td>23CS101</td><td>Operating Systems</td><td>L</td><td>S1</td><td>20</td><td>18</td><td>90.00</td></tr>
    </table>
    </div></body></html>
    """
    res_lxml = erp_scraper.parse_attendance_tables(html)
    soup_hp = BeautifulSoup(html, "html.parser")
    res_hp = erp_scraper._parse_attendance_table_tag(soup_hp.select_one("table"))
    assert res_lxml == res_hp
    assert len(res_lxml) == 1
    assert res_lxml[0]["courseCode"] == "23CS101"


def test_active_http_client_not_closed_during_lru_eviction(monkeypatch):
    async def run():
        monkeypatch.setattr(erp_scraper, "MAX_HTTP_CLIENTS", 2)
        c1 = await erp_scraper.get_or_create_user_client("active_u1", {"PHPSESSID": "1"})
        c1._active_requests = 1  # Simulate in-flight request
        c2 = await erp_scraper.get_or_create_user_client("idle_u2", {"PHPSESSID": "2"})
        c3 = await erp_scraper.get_or_create_user_client("idle_u3", {"PHPSESSID": "3"})

        assert c1.is_closed is False  # Active client must NOT be closed
        assert c2.is_closed is True   # Idle client was evicted instead
        assert c3.is_closed is False
        c1._active_requests = 0

    asyncio.run(run())


def test_locked_user_login_lock_not_evicted(monkeypatch):
    async def run():
        monkeypatch.setattr(erp_scraper, "MAX_LOGIN_LOCKS", 2)
        erp_scraper._user_login_locks.clear()
        lock1 = erp_scraper.get_user_login_lock("locked_stu")
        await lock1.acquire()
        try:
            _ = erp_scraper.get_user_login_lock("other_stu_1")
            _ = erp_scraper.get_user_login_lock("other_stu_2")
            # locked_stu must still be the exact same Lock object
            assert erp_scraper.get_user_login_lock("locked_stu") is lock1
        finally:
            lock1.release()
            erp_scraper._user_login_locks.clear()

    asyncio.run(run())


def test_run_full_sync_410_coordinated_recovery():
    async def run():
        reused_client = await erp_scraper.get_or_create_user_client("stu_410", {"PHPSESSID": "old"})
        reused_client._reused_from_cache = True
        fresh_client = await erp_scraper.get_or_create_user_client("stu_410_fresh", {"PHPSESSID": "new"})
        fresh_client._reused_from_cache = False

        login_calls = 0

        async def fake_login(payload):
            nonlocal login_calls
            login_calls += 1
            return fresh_client if payload.get("forceLogin") else reused_client

        async def fake_att(payload, session=None):
            if session is reused_client:
                raise erp_scraper.AppError("ERP session expired. Please re-authenticate.", 410)
            return [{"courseCode": "23CS101", "subject": "OS", "L": 95}]

        with patch.object(main, "perform_login", side_effect=fake_login), \
             patch.object(main, "get_menu_data", new=AsyncMock(return_value={})), \
             patch.object(main, "sync_attendance", side_effect=fake_att), \
             patch.object(main, "sync_timetable", new=AsyncMock(return_value={"grid": [], "mappings": []})), \
             patch.object(main, "sync_seating_plan", new=AsyncMock(return_value=[])), \
             patch.object(main, "sync_cgpa", new=AsyncMock(return_value={})):
            res = await main.run_full_sync({
                "erpId": "stu_410",
                "password": "pw",
                "academicYear": "2025-2026",
                "semesterId": "Even Sem",
                "modules": ["attendance"],
            })
            assert login_calls == 2  # 1 initial reused + 1 coordinated forceLogin
            assert res["syncStatus"] == "LIVE_SYNCED"
            assert len(res["attendance"]) == 1

    asyncio.run(run())


def test_seating_plan_url_caching_and_negative_404_cache():
    async def run():
        erp_scraper.invalidate_working_module_url("seatingPlan", "2025-2026", "Even Sem")
        erp_scraper.invalidate_working_module_url("seatingPlan", "", "")
        erp_scraper._negative_url_cache.clear()
        erp_scraper._working_url_cache.clear()
        conn = erp_scraper.get_db_connection()
        conn.execute("DELETE FROM kv_cache WHERE key LIKE 'neg_url:%'")
        conn.commit()
        conn.close()
        mock_client = await erp_scraper.get_or_create_user_client("stu_seat_cache", {"PHPSESSID": "ok"})
        calls = []

        working_html = """
        <html><body><table>
          <tr><th>Course Code</th><th>Subject</th><th>Date</th><th>Exam Slot</th><th>Room</th><th>Seat</th><th>Exam Type</th></tr>
          <tr><td>23CS101</td><td>OS</td><td>2026-04-15</td><td>FN</td><td>C201</td><td>12</td><td>End-Sem</td></tr>
        </table></body></html>
        """

        async def fake_req(session, url, headers=None, stream=False):
            calls.append(url)
            if "stud_my_seating_plan" in url:
                return httpx.Response(200, text=working_html, request=httpx.Request("GET", url))
            req = httpx.Request("GET", url)
            resp = httpx.Response(404, request=req)
            raise httpx.HTTPStatusError("404", request=req, response=resp)

        with patch.object(erp_scraper, "find_all_menu_links_by_keywords", new=AsyncMock(return_value=[])), \
             patch.object(erp_scraper, "request_page", side_effect=fake_req):
            res1 = await erp_scraper.sync_seating_plan(
                {"erpId": "stu_seat_cache", "academicYear": "2025-2026", "semesterId": "Even Sem"},
                session=mock_client,
            )
            assert len(res1) == 1
            assert len(calls) == 4  # Initial discovery probed 4 candidate URLs, marked 3 as 404

            # Second call should ONLY hit the cached working URL (1 request!)
            calls.clear()
            res2 = await erp_scraper.sync_seating_plan(
                {"erpId": "stu_seat_cache", "academicYear": "2025-2026", "semesterId": "Even Sem"},
                session=mock_client,
            )
            assert len(res2) == 1
            assert len(calls) == 1
            assert "stud_my_seating_plan" in calls[0]

    asyncio.run(run())


def test_seating_plan_all_404_vs_valid_empty_semester():
    async def run():
        erp_scraper._negative_url_cache.clear()
        erp_scraper._working_url_cache.clear()
        mock_client = await erp_scraper.get_or_create_user_client("stu_seat_empty", {"PHPSESSID": "ok"})

        async def fake_all_404(session, url, headers=None, stream=False):
            req = httpx.Request("GET", url)
            resp = httpx.Response(404, request=req)
            raise httpx.HTTPStatusError("404", request=req, response=resp)

        with patch.object(erp_scraper, "find_all_menu_links_by_keywords", new=AsyncMock(return_value=[])), \
             patch.object(erp_scraper, "request_page", side_effect=fake_all_404):
            with pytest.raises(erp_scraper.AppError) as exc_info:
                await erp_scraper.sync_seating_plan(
                    {"erpId": "stu_seat_empty", "academicYear": "2026-2027", "semesterId": "Even Sem"},
                    session=mock_client,
                )
            assert exc_info.value.status_code == 502

        # Valid 200 OK with historical 2025-2026 records -> filtered to 0 for 2026-2027 Even Sem
        erp_scraper._negative_url_cache.clear()
        hist_html = """
        <html><body><table>
          <tr><th>Course Code</th><th>Subject</th><th>Date</th><th>Exam Slot</th><th>Room</th><th>Seat</th><th>Exam Type</th></tr>
          <tr><td>23CS101</td><td>OS</td><td>2025-11-15</td><td>FN</td><td>C201</td><td>12</td><td>In-Sem 2</td></tr>
        </table></body></html>
        """

        async def fake_hist(session, url, headers=None, stream=False):
            if "stud_my_seating_plan" in url:
                return httpx.Response(200, text=hist_html, request=httpx.Request("GET", url))
            req = httpx.Request("GET", url)
            raise httpx.HTTPStatusError("404", request=req, response=httpx.Response(404, request=req))

        with patch.object(erp_scraper, "find_all_menu_links_by_keywords", new=AsyncMock(return_value=[])), \
             patch.object(erp_scraper, "request_page", side_effect=fake_hist):
            res = await erp_scraper.sync_seating_plan(
                {"erpId": "stu_seat_empty", "academicYear": "2026-2027", "semesterId": "Even Sem"},
                session=mock_client,
            )
            assert res == []

    asyncio.run(run())


def test_selective_sync_does_not_mark_unrequested_cache_as_mixed():
    async def run():
        main.set_cached_timetable("stu_sel", "2026-2027", "Even Sem", {
            "grid": [{"day": "Mon", "slots": []}],
            "mappings": [],
            "refreshedAt": "2026-12-28T00:00:00Z",
        })
        main.set_cached_seating_plan("stu_sel", "2026-2027", "Even Sem", [{"courseCode": "23CS101", "room": "C201"}])
        main.set_cached_cgpa("stu_sel", {"value": 9.2, "subjects": [], "semesters": []})
        mock_client = await erp_scraper.get_or_create_user_client("stu_sel", {"PHPSESSID": "ok"})

        with patch.object(main, "perform_login", new=AsyncMock(return_value=mock_client)), \
             patch.object(main, "get_menu_data", new=AsyncMock(return_value={})), \
             patch.object(main, "sync_attendance", new=AsyncMock(return_value=[{"courseCode": "23CS101", "subject": "OS", "L": 90}])):
            res = await main.run_full_sync({
                "erpId": "stu_sel",
                "password": "pw",
                "academicYear": "2026-2027",
                "semesterId": "Even Sem",
                "modules": ["attendance"],
            })
            assert res["syncStatus"] == "LIVE_SYNCED"
            assert res["dataSource"] == "ERP"
            assert res["featureStatus"]["timetable"]["requested"] is False
            assert res["featureStatus"]["timetable"]["status"] == "skipped"
            assert res["featureStatus"]["timetable"]["source"] == "CACHE"

    asyncio.run(run())


def test_supabase_safe_retries_winerror_10035():
    import supabase_client
    attempts = 0

    def flaky_call():
        nonlocal attempts
        attempts += 1
        if attempts < 3:
            raise OSError("[WinError 10035] A non-blocking socket operation could not be completed immediately")
        return {"ok": True}

    res = supabase_client.execute_supabase_safe(flaky_call, retries=2)
    assert res == {"ok": True}
    assert attempts == 3


def test_ssl_context_reused_across_clients():
    ctx1 = erp_scraper._get_ssl_verify()
    ctx2 = erp_scraper._get_ssl_verify()
    assert ctx1 is ctx2


def test_negative_url_cache_persists_across_memory_clear():
    url = "https://erp.test/index.php?r=studentexam/hallticket/index&per-page=100"
    erp_scraper._negative_url_cache.clear()
    erp_scraper.mark_negative_url(url)
    # Simulate backend restart by clearing L1 memory dict
    erp_scraper._negative_url_cache.clear()
    assert erp_scraper.is_negative_cached_url(url) is True


def test_timetable_log_redacts_csrf_token(capsys):
    async def run():
        mock_client = await erp_scraper.get_or_create_user_client("stu_csrf_log", {"PHPSESSID": "ok"})
        secret_csrf = "SECRET_CSRF_TOKEN_987654321"
        form_html = f"""
        <html><body>
        <form action="/tt" method="post">
          <input type="hidden" name="_csrf" value="{secret_csrf}"/>
          <select name="acad"><option value="18">2026-2027</option></select>
          <select name="sem"><option value="2">Even Sem</option></select>
        </form>
        </body></html>
        """
        tt_html = """
        <html><body><table>
          <tr><th>Day</th><th>1</th></tr>
          <tr><td>Mon</td><td>23CS101-L-C101</td></tr>
        </table></body></html>
        """

        async def fake_req(session, url, headers=None, stream=False):
            return httpx.Response(200, text=form_html, request=httpx.Request("GET", url))

        async def fake_sub(session, form, data, referer):
            return httpx.Response(200, text=tt_html, request=httpx.Request("POST", "https://erp.test/tt"))

        with patch.object(erp_scraper, "request_page", side_effect=fake_req), \
             patch.object(erp_scraper, "submit_form", side_effect=fake_sub):
            await erp_scraper.fetch_timetable_from_url(
                mock_client,
                "https://erp.test/tt",
                {"academicYear": "2026-2027", "semesterId": "Even Sem"},
            )
        captured = capsys.readouterr().out
        assert secret_csrf not in captured

    asyncio.run(run())


def test_cgpa_duration_and_working_url_cache():
    async def run():
        erp_scraper.invalidate_working_module_url("cgpa", "", "")
        erp_scraper._working_url_cache.clear()
        mock_client = await erp_scraper.get_or_create_user_client("stu_cgpa_t", {"PHPSESSID": "ok"})
        cgpa_html = "<html><body><div>CGPA: 9.45</div><table><tr><th>Semester</th><th>SGPA</th><th>CGPA</th></tr><tr><td>Sem 1</td><td>9.45</td><td>9.45</td></tr></table></body></html>"

        async def fake_req(session, url, headers=None, stream=False):
            return httpx.Response(200, text=cgpa_html, request=httpx.Request("GET", url))

        with patch.object(erp_scraper, "find_menu_link_by_keywords", new=AsyncMock(return_value="")) as mock_menu, \
             patch.object(erp_scraper, "request_page", side_effect=fake_req):
            res1 = await erp_scraper.sync_cgpa({"erpId": "stu_cgpa_t"}, session=mock_client)
            assert 0.0 <= res1["duration_seconds"] < 10.0
            assert res1["value"] == 9.45
            assert mock_menu.await_count == 1

            # Second call should use cached working CGPA URL and skip menu lookup
            res2 = await erp_scraper.sync_cgpa({"erpId": "stu_cgpa_t"}, session=mock_client)
            assert 0.0 <= res2["duration_seconds"] < 10.0
            assert mock_menu.await_count == 1

    asyncio.run(run())


def test_timetable_skips_menu_lookup_when_working_url_cached():
    async def run():
        mock_client = await erp_scraper.get_or_create_user_client("stu_tt_menu", {"PHPSESSID": "ok"})
        erp_scraper.cache_working_module_url("timetable", "2026-2027", "Even Sem", "https://erp.test/tt-cached")

        with patch.object(erp_scraper, "find_menu_link_by_keywords", new=AsyncMock()) as mock_menu, \
             patch.object(erp_scraper, "fetch_timetable_from_url", new=AsyncMock(return_value=({"grid": [{"day": "Mon"}], "mappings": []}, "<table></table>"))):
            res = await erp_scraper.sync_timetable(
                {"erpId": "stu_tt_menu", "academicYear": "2026-2027", "semesterId": "Even Sem"},
                session=mock_client,
            )
            assert res["status"] == "ok"
            mock_menu.assert_not_called()

    asyncio.run(run())


def test_captcha_session_is_logged_in_reused_without_verify():
    async def run():
        erp_scraper.clear_user_erp_session("stu_cap_reuse")
        erp_scraper.save_captcha_session("cap_logged_1", {
            "cookies": {"PHPSESSID": "cap_ok"},
            "login_html": "",
            "created_at": 9999999999.0,
            "is_logged_in": True,
            "dashboard_html": "",
        })
        with patch.object(erp_scraper, "verify_session", new=AsyncMock()) as mock_verify:
            sess = await erp_scraper.perform_login({
                "erpId": "stu_cap_reuse",
                "password": "pw",
                "captchaSessionId": "cap_logged_1",
            })
            assert sess._reused_from_cache is True
            mock_verify.assert_not_called()

    asyncio.run(run())
