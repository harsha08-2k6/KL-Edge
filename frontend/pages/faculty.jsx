import { Search, Download, MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Layout } from "../components/Layout.jsx";
import { GlassCard, GlassPanel, GlassInput, GlassDropdown, GlassButton } from "../components/glass/index.js";
import { fetchFaculty } from "../utils/api.js";

export default function Faculty() {
  const [query, setQuery] = useState("");
  const [branch, setBranch] = useState("");
  const [faculty, setFaculty] = useState([]);

  useEffect(() => {
    fetchFaculty()
      .then((res) => {
        setFaculty(Array.isArray(res) ? res : res?.faculty || res?.data || []);
      })
      .catch(() => setFaculty([]));
  }, []);

  const branches = useMemo(() => {
    const unique = new Set();
    faculty.forEach((entry) => {
      if (entry.department) unique.add(entry.department);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [faculty]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let filtered = faculty;
    if (branch) {
      filtered = filtered.filter((entry) => entry.department === branch);
    }
    if (!needle) return filtered;

    return filtered.filter((entry) =>
      `${entry.faculty} ${entry.cabin} ${entry.roomNo || ""} ${entry.cabinSeq || ""} ${entry.department || ""} ${entry.empId || ""}`.toLowerCase().includes(needle)
    );
  }, [branch, faculty, query]);

  const exportFacultyCSV = () => {
    if (!results || !results.length) return;
    const headers = ["Employee ID", "Faculty Name", "Department", "Cabin", "Room Number"];
    const rows = results.map(entry => [
      entry.empId || "",
      entry.faculty || "",
      entry.department || "",
      entry.cabin || "",
      entry.roomNo || ""
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `faculty_list_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Layout title="Faculty Directory" subtitle="CAMPUS DIRECTORY">
      <GlassPanel className="p-4 mb-5">
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-[1fr_auto_auto]">
          <GlassInput
            icon={Search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search faculty name, department, or cabin..."
          />

          <div className="sm:min-w-[180px]">
            <span className="sr-only">Branch filter</span>
            <GlassDropdown
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
            >
              <option value="">All branches</option>
              {branches.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </GlassDropdown>
          </div>

          <GlassButton
            onClick={exportFacultyCSV}
            disabled={!results.length}
            variant="glass"
            className="h-11 px-4"
            title="Export CSV"
          >
            <Download size={16} />
            Export
          </GlassButton>
        </div>
      </GlassPanel>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:gap-4">
        {results.map((entry) => (
          <GlassCard
            key={`${entry.faculty}-${entry.cabin}-${entry.empId || ""}`}
            hover
            className="flex items-center justify-between gap-3 p-4 md:flex-col md:items-start md:p-5"
          >
            <div className="flex-1 w-full min-w-0">
              <h2 className="text-sm md:text-base font-black text-white line-clamp-2" title={entry.faculty}>
                {entry.faculty}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {entry.department && (
                  <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    {entry.department}
                  </span>
                )}
                {entry.empId && (
                  <span className="text-[10px] font-bold text-[#38bdf8]">
                    ID: {entry.empId}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right md:text-left md:mt-auto md:w-full md:flex md:items-center md:justify-between md:pt-4 md:border-t md:border-white/[0.08]">
              <p className="inline-flex items-center gap-1.5 rounded-xl border border-[#38bdf8]/25 bg-[#38bdf8]/10 px-2.5 py-1 text-xs font-black text-[#38bdf8]">
                <MapPin size={12} />
                <span>{entry.cabin}</span>
              </p>
              {entry.roomNo && entry.roomNo !== entry.cabin && (
                <p className="mt-1 text-[10px] font-bold uppercase text-slate-400 md:mt-0">
                  Room: {entry.roomNo}
                </p>
              )}
            </div>
          </GlassCard>
        ))}
      </section>
    </Layout>
  );
}
