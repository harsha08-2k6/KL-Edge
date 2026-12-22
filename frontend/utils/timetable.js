export const SLOT_TIMES = {
  "1": { start: "07:10 AM", end: "08:00 AM", startMinutes: 7 * 60 + 10, endMinutes: 8 * 60 },
  "2": { start: "08:00 AM", end: "08:50 AM", startMinutes: 8 * 60, endMinutes: 8 * 60 + 50 },
  "3": { start: "09:20 AM", end: "10:10 AM", startMinutes: 9 * 60 + 20, endMinutes: 10 * 60 + 10 },
  "4": { start: "10:10 AM", end: "11:00 AM", startMinutes: 10 * 60 + 10, endMinutes: 11 * 60 },
  "5": { start: "11:10 AM", end: "12:00 PM", startMinutes: 11 * 60 + 10, endMinutes: 12 * 60 },
  "6": { start: "12:00 PM", end: "12:50 PM", startMinutes: 12 * 60, endMinutes: 12 * 60 + 50 },
  "7": { start: "01:00 PM", end: "01:50 PM", startMinutes: 13 * 60, endMinutes: 13 * 60 + 50 },
  "8": { start: "02:00 PM", end: "02:50 PM", startMinutes: 14 * 60, endMinutes: 14 * 60 + 50 },
  "9": { start: "02:50 PM", end: "03:40 PM", startMinutes: 14 * 60 + 50, endMinutes: 15 * 60 + 40 },
  "10": { start: "03:50 PM", end: "04:40 PM", startMinutes: 15 * 60 + 50, endMinutes: 16 * 60 + 40 },
  "11": { start: "04:40 PM", end: "05:30 PM", startMinutes: 16 * 60 + 40, endMinutes: 17 * 60 + 30 },
  "12": { start: "05:40 PM", end: "06:30 PM", startMinutes: 17 * 60 + 40, endMinutes: 18 * 60 + 30 },
  "13": { start: "06:30 PM", end: "07:20 PM", startMinutes: 18 * 60 + 30, endMinutes: 19 * 60 + 20 }
};

function stripTimeRanges(text = "") {
  return String(text || "").replace(
    /\b\d{1,2}:\d{2}(?:\s*(?:AM|PM))?(?:\s*[-–to]+\s*\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)?/gi,
    " "
  );
}

function parseTimeToMinutes(timeStr = "", fallbackPmThreshold = 6) {
  const match = String(timeStr || "").trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const ampm = match[3];
  if (ampm) {
    if (ampm.toUpperCase() === "PM" && hour < 12) hour += 12;
    if (ampm.toUpperCase() === "AM" && hour === 12) hour = 0;
  } else if (hour >= 1 && hour <= fallbackPmThreshold) {
    hour += 12;
  }
  return hour * 60 + minute;
}

function formatMinutesTo12h(totalMinutes) {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 > 12 ? h24 - 12 : (h24 === 0 ? 12 : h24);
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function getSlotNumbers(slot) {
  const raw = String(slot || "");
  const withoutTimes = stripTimeRanges(raw);
  const matches = withoutTimes.match(/\b\d{1,2}\b/g) || [];
  const valid = matches
    .map((n) => String(parseInt(n, 10)))
    .filter((n) => Boolean(SLOT_TIMES[n]));

  if (valid.length > 0) {
    return valid;
  }

  // Fallback: match explicit start time against SLOT_TIMES
  const startMinutes = parseTimeToMinutes(raw);
  if (startMinutes !== null) {
    const matchedEntry = Object.entries(SLOT_TIMES).find(
      ([, info]) => Math.abs(info.startMinutes - startMinutes) <= 5
    );
    if (matchedEntry) {
      return [matchedEntry[0]];
    }
  }

  return [];
}

export function getSlotNumber(slot) {
  const nums = getSlotNumbers(slot);
  if (nums.length > 0) return nums[0];
  const withoutTimes = stripTimeRanges(slot);
  const match = withoutTimes.match(/\d+/);
  return match ? String(parseInt(match[0], 10)) : "";
}

export function getSlotTime(slot) {
  return SLOT_TIMES[getSlotNumber(slot)] || null;
}

export function getSlotTimeRange(slot) {
  const nums = getSlotNumbers(slot);
  if (nums.length > 0) {
    const startTime = SLOT_TIMES[nums[0]];
    const endTime = SLOT_TIMES[nums[nums.length - 1]];
    if (startTime && endTime) {
      return {
        start: startTime.start,
        end: endTime.end,
        startMinutes: startTime.startMinutes,
        endMinutes: Math.max(startTime.endMinutes, endTime.endMinutes)
      };
    }
  }

  // Fallback: parse explicit "HH:MM - HH:MM" range from slot string
  const raw = String(slot || "");
  const rangeMatch = raw.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*[-–to]+\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
  if (rangeMatch) {
    const startMinutes = parseTimeToMinutes(rangeMatch[1]);
    const endMinutes = parseTimeToMinutes(rangeMatch[2]);
    if (startMinutes !== null && endMinutes !== null && endMinutes > startMinutes) {
      return {
        start: formatMinutesTo12h(startMinutes),
        end: formatMinutesTo12h(endMinutes),
        startMinutes,
        endMinutes
      };
    }
  }

  return null;
}

export function formatSlotWithTime(slot) {
  const nums = getSlotNumbers(slot);
  if (nums.length > 1) {
    const startNum = nums[0];
    const endNum = nums[nums.length - 1];
    const startTime = SLOT_TIMES[startNum];
    const endTime = SLOT_TIMES[endNum];
    if (startTime && endTime) {
      return `Slot ${startNum}-${endNum} - ${startTime.start} - ${endTime.end}`;
    }
  }

  if (nums.length === 1) {
    const slotNumber = nums[0];
    const time = SLOT_TIMES[slotNumber];
    if (time) {
      return `Slot ${slotNumber} - ${time.start} - ${time.end}`;
    }
  }

  return slot || "";
}

export function parseSlotStartTime(slot) {
  const time = getSlotTime(slot);
  if (time) {
    return {
      hour: Math.floor(time.startMinutes / 60),
      minute: time.startMinutes % 60
    };
  }

  const cleaned = String(slot || "").trim();
  const match = cleaned.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;

  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const ampm = match[3];

  if (ampm) {
    if (ampm.toUpperCase() === "PM" && hour < 12) hour += 12;
    if (ampm.toUpperCase() === "AM" && hour === 12) hour = 0;
  } else if (hour >= 1 && hour <= 6) {
    hour += 12;
  }

  return { hour, minute };
}

export function formatSlotStartTime(slot) {
  const time = getSlotTime(slot);
  if (time) return time.start.replace(/\s/g, "");

  const parsed = parseSlotStartTime(slot);
  if (!parsed) return slot || "";

  const displayHour = parsed.hour > 12 ? parsed.hour - 12 : (parsed.hour === 0 ? 12 : parsed.hour);
  return `${String(displayHour).padStart(2, "0")}:${String(parsed.minute).padStart(2, "0")}`;
}

export function normalizeSubjectKey(value = "") {
  return String(value).trim().toUpperCase();
}

export function extractCourseCodesFromText(value = "") {
  const text = normalizeSubjectKey(value);
  const matches = text.match(/\b\d{2}[A-Z]{2,6}[0-9A-Z]{3,6}\b|\b\d{2}[A-Z]{2,8}\d{2,4}[A-Z]?\b/g) || [];
  return Array.from(new Set(matches));
}

export function extractTimetableCourseCodes(timetable = {}) {
  const codes = new Set();
  const grid = Array.isArray(timetable) ? timetable : timetable?.grid;
  const mappings = Array.isArray(timetable?.mappings) ? timetable.mappings : [];

  if (Array.isArray(grid)) {
    grid.forEach((row) => {
      if (!Array.isArray(row)) return;
      row.forEach((cell) => {
        extractCourseCodesFromText(cell).forEach((code) => codes.add(code));
      });
    });
  }

  mappings.forEach((mapping) => {
    [
      mapping?.courseCode,
      mapping?.code,
      mapping?.subjectCode,
      mapping?.subject,
      mapping?.course,
      mapping?.title,
      mapping?.value
    ].forEach((value) => {
      extractCourseCodesFromText(value).forEach((code) => codes.add(code));
    });
  });

  return Array.from(codes).sort((a, b) => a.localeCompare(b));
}

export function buildSubjectNameMap(attendance = [], customNames = {}) {
  const map = {};

  attendance.forEach((item) => {
    const code = normalizeSubjectKey(item?.courseCode || item?.code || item?.subjectCode);
    const subject = String(item?.subject || item?.course || item?.title || "").trim();
    if (code && subject) {
      map[code] = subject;
    }
  });

  Object.entries(customNames || {}).forEach(([key, value]) => {
    const normalizedKey = normalizeSubjectKey(key);
    const name = String(value || "").trim();
    if (normalizedKey && name) {
      map[normalizedKey] = name;
    }
  });

  return map;
}

export function getSubjectDisplayName(value, subjectMap = {}) {
  const text = String(value || "").trim();
  const normalizedText = normalizeSubjectKey(text);
  if (!normalizedText) return "";

  if (subjectMap[normalizedText]) {
    return subjectMap[normalizedText];
  }

  const sortedKeys = Object.keys(subjectMap).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (normalizedText.includes(key)) {
      return subjectMap[key];
    }
  }

  return "";
}

export const CLASS_TYPE_LABELS = {
  L: "Lecture",
  T: "Tutorial",
  P: "Practical",
  S: "Skill"
};

export function extractClassType(text = "") {
  const str = String(text || "").trim();
  if (!str) return { classType: "", classTypeLabel: "" };

  // Prefer the token immediately following a course code (e.g. "24CS04EF-L - S-1" or "23CS06EF - L - ...")
  const afterCode = str.match(
    /\b(?:\d{2}[A-Z]{2,6}[0-9A-Z]{3,6}|\d{2}[A-Z]{2,8}\d{2,4}[A-Z]?)\s*-\s*([LTPS])(?=\s*-|\s|$)/i
  );
  const fallback = !afterCode
    ? str.match(/(?:^|\s)-\s*([LTPS])(?=\s+-|\s*$)/i)
    : null;

  const code = (afterCode?.[1] || fallback?.[1] || "").toUpperCase();
  return {
    classType: code,
    classTypeLabel: CLASS_TYPE_LABELS[code] || ""
  };
}

export function parseCellValue(value = "") {
  const text = String(value).trim();

  // Match KL-specific "-RoomNo-" format first
  const roomNoMatch = text.match(/^(.*?)\s*-RoomNo-?\s*(.+)$/i);
  if (roomNoMatch) {
    const rawCourse = roomNoMatch[1].trim();
    const codeMatch = rawCourse.match(/\b(\d{2}[A-Z]{2,6}[0-9A-Z]{3,6}|\d{2}[A-Z]{2,8}\d{2,4}[A-Z]?)\b/);
    const { classType, classTypeLabel } = extractClassType(rawCourse);
    return {
      courseCode: codeMatch ? codeMatch[0] : rawCourse,
      classroom: roomNoMatch[2].trim(),
      rawCourse,
      classType,
      classTypeLabel
    };
  }

  // Match patterns like "20CS3101 / 301" or "20CS3101/Room 301" or "20CS3101 301" or "20CS3101\n301"
  const match = text.match(/^([^/\n]+?)\s*[/\n]\s*(.+)$/);
  if (match) {
    const rawCourse = match[1].trim();
    const codeMatch = rawCourse.match(/\b(\d{2}[A-Z]{2,6}[0-9A-Z]{3,6}|\d{2}[A-Z]{2,8}\d{2,4}[A-Z]?)\b/);
    const { classType, classTypeLabel } = extractClassType(rawCourse);
    return {
      courseCode: codeMatch ? codeMatch[0] : rawCourse,
      classroom: match[2].trim(),
      rawCourse,
      classType,
      classTypeLabel
    };
  }
  // Try splitting on whitespace if last token looks like a room (short alphanumeric)
  const parts = text.split(/\s+/);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (/^[A-Z0-9]{2,8}$/i.test(last) && last !== text) {
      const rawCourse = parts.slice(0, -1).join(" ");
      const codeMatch = rawCourse.match(/\b(\d{2}[A-Z]{2,6}[0-9A-Z]{3,6}|\d{2}[A-Z]{2,8}\d{2,4}[A-Z]?)\b/);
      const { classType, classTypeLabel } = extractClassType(rawCourse);
      return {
        courseCode: codeMatch ? codeMatch[0] : rawCourse,
        classroom: last,
        rawCourse,
        classType,
        classTypeLabel
      };
    }
  }
  const codeMatch = text.match(/\b(\d{2}[A-Z]{2,6}[0-9A-Z]{3,6}|\d{2}[A-Z]{2,8}\d{2,4}[A-Z]?)\b/);
  const { classType, classTypeLabel } = extractClassType(text);
  return { courseCode: codeMatch ? codeMatch[0] : text, classroom: "", rawCourse: text, classType, classTypeLabel };
}

export function getShortSubjectName(value, subjectMap = {}) {
  const displayName = getSubjectDisplayName(value, subjectMap);
  if (!displayName) {
    return String(value || "");
  }
  const matchedName = displayName;
  const cleanUpper = matchedName.toUpperCase();

  if (cleanUpper.includes("DESIGN AND ANALYSIS OF ALGORITHMS") || cleanUpper.includes("DAA")) return "DAA";
  if (cleanUpper.includes("PYTHON") || cleanUpper.includes("FULL STACK")) return "Python";
  if (cleanUpper.includes("CLOUD")) return "Cloud";
  if (cleanUpper.includes("MATHEMATICAL OPTIMIZATION") || cleanUpper.includes("OPTIMIZATION")) return "Math Optimization";
  if (cleanUpper.includes("BLOCK CHAIN") || cleanUpper.includes("BLOCKCHAIN")) return "Blockchain";
  if (cleanUpper.includes("COMPUTER NETWORKS") || cleanUpper.includes("CN")) return "CN";

  const words = matchedName
    .split(" ")
    .filter((word) => word.length > 2 && !["AND", "FOR", "THE"].includes(word.toUpperCase()));

  return words.length ? words.slice(0, 2).join(" ") : matchedName;
}

export function parseClassDetails(value = "") {
  const parsed = parseCellValue(value);
  let courseCode = parsed.courseCode;
  let classroom = parsed.classroom;
  let faculty = "";
  let type = "";

  // If courseCode contains dashes (e.g. "20CS3101 - L - DR. JOHN DOE")
  const parts = parsed.courseCode.split(/\s*-\s*/);
  if (parts.length >= 2) {
    courseCode = parts[0].trim();
    // Check if the second part is a short class type indicator (L, T, P)
    if (/^[LTP]$/i.test(parts[1].trim())) {
      type = parts[1].trim().toUpperCase();
      if (parts[2]) {
        faculty = parts.slice(2).join(" - ").trim();
      }
    } else {
      faculty = parts.slice(1).join(" - ").trim();
    }
  }

  return {
    raw: value,
    courseCode,
    classroom,
    faculty,
    type
  };
}

export function detectTimetableChanges(oldTimetable, newTimetable, subjectMap = {}) {
  try {
    const oldGrid = oldTimetable?.grid;
  const newGrid = newTimetable?.grid;
  if (!Array.isArray(oldGrid) || !oldGrid.length || !Array.isArray(newGrid) || !newGrid.length) {
    return [];
  }

  const { schedule: oldSchedule } = buildWeekSchedule(oldGrid);
  const { schedule: newSchedule } = buildWeekSchedule(newGrid);

  const allChanges = [];

  dayOrder.forEach((day) => {
    const oldClasses = {};
    (oldSchedule[day] || []).forEach((item) => {
      oldClasses[item.slot] = {
        slot: item.slot,
        ...parseClassDetails(item.value)
      };
    });

    const newClasses = {};
    (newSchedule[day] || []).forEach((item) => {
      newClasses[item.slot] = {
        slot: item.slot,
        ...parseClassDetails(item.value)
      };
    });

    const addedList = [];
    const cancelledList = [];

    // Find added and modified
    Object.keys(newClasses).forEach((slot) => {
      const newClass = newClasses[slot];
      const oldClass = oldClasses[slot];

      if (!oldClass) {
        addedList.push(newClass);
      } else {
        if (newClass.raw !== oldClass.raw) {
          if (newClass.courseCode !== oldClass.courseCode) {
            allChanges.push({
              type: "subject_changed",
              day,
              slot,
              courseCode: newClass.courseCode,
              oldCourseCode: oldClass.courseCode,
              oldSubject: getSubjectDisplayName(oldClass.courseCode, subjectMap) || oldClass.courseCode,
              newSubject: getSubjectDisplayName(newClass.courseCode, subjectMap) || newClass.courseCode
            });
          } else {
            if (newClass.classroom !== oldClass.classroom) {
              allChanges.push({
                type: "room_changed",
                day,
                slot,
                courseCode: newClass.courseCode,
                subject: getSubjectDisplayName(newClass.courseCode, subjectMap) || newClass.courseCode,
                oldRoom: oldClass.classroom || "No Room",
                newRoom: newClass.classroom
              });
            }
            if (newClass.faculty !== oldClass.faculty) {
              allChanges.push({
                type: "faculty_changed",
                day,
                slot,
                courseCode: newClass.courseCode,
                subject: getSubjectDisplayName(newClass.courseCode, subjectMap) || newClass.courseCode,
                oldFaculty: oldClass.faculty || "No Faculty",
                newFaculty: newClass.faculty
              });
            }
          }
        }
      }
    });

    // Find cancelled
    Object.keys(oldClasses).forEach((slot) => {
      if (!newClasses[slot]) {
        cancelledList.push(oldClasses[slot]);
      }
    });

    // Match rescheduling (same courseCode added and cancelled on the same day)
    const pairedAddedIdx = new Set();
    const pairedCancelledIdx = new Set();

    cancelledList.forEach((oldClass, oldIdx) => {
      const matchingAddedIdx = addedList.findIndex(
        (newClass, newIdx) =>
          !pairedAddedIdx.has(newIdx) && newClass.courseCode === oldClass.courseCode
      );

      if (matchingAddedIdx !== -1) {
        const newClass = addedList[matchingAddedIdx];
        pairedAddedIdx.add(matchingAddedIdx);
        pairedCancelledIdx.add(oldIdx);

        allChanges.push({
          type: "rescheduled",
          day,
          courseCode: oldClass.courseCode,
          subject: getSubjectDisplayName(oldClass.courseCode, subjectMap) || oldClass.courseCode,
          oldSlot: oldClass.slot,
          newSlot: newClass.slot,
          oldRoom: oldClass.classroom || "No Room",
          newRoom: newClass.classroom || "No Room"
        });
      }
    });

    // Add remaining additions and cancellations
    addedList.forEach((newClass, idx) => {
      if (!pairedAddedIdx.has(idx)) {
        allChanges.push({
          type: "added",
          day,
          slot: newClass.slot,
          courseCode: newClass.courseCode,
          subject: getSubjectDisplayName(newClass.courseCode, subjectMap) || newClass.courseCode,
          room: newClass.classroom || "No Room"
        });
      }
    });

    cancelledList.forEach((oldClass, idx) => {
      if (!pairedCancelledIdx.has(idx)) {
        allChanges.push({
          type: "cancelled",
          day,
          slot: oldClass.slot,
          courseCode: oldClass.courseCode,
          subject: getSubjectDisplayName(oldClass.courseCode, subjectMap) || oldClass.courseCode
        });
      }
    });
  });

    return allChanges;
  } catch (err) {
    console.warn("[timetable:changes] Error detecting timetable changes:", err);
    return [];
  }
}

export function detectRoomChanges(oldTimetable, newTimetable) {
  const changes = detectTimetableChanges(oldTimetable, newTimetable);
  return changes
    .filter((ch) => ch.type === "room_changed")
    .map((ch) => ({
      courseCode: ch.courseCode,
      oldRoom: ch.oldRoom,
      newRoom: ch.newRoom,
      day: ch.day,
      slot: ch.slot
    }));
}

export function detectSeatingChanges(oldPlan, newPlan) {
  const oldEntries = Array.isArray(oldPlan) ? oldPlan : (oldPlan?.entries || []);
  const newEntries = Array.isArray(newPlan) ? newPlan : (newPlan?.entries || []);

  const changes = [];

  newEntries.forEach((newEntry) => {
    const oldEntry = oldEntries.find(
      (old) =>
        (old.courseCode || "").trim().toUpperCase() === (newEntry.courseCode || "").trim().toUpperCase() &&
        (old.examType || "").trim().toUpperCase() === (newEntry.examType || "").trim().toUpperCase() &&
        (old.date || "") === (newEntry.date || "")
    );

    if (oldEntry) {
      const roomChanged = (oldEntry.room || "") !== (newEntry.room || "");
      const seatChanged = (oldEntry.seat || "") !== (newEntry.seat || "");
      const blockChanged = (oldEntry.block || "") !== (newEntry.block || "");

      if (roomChanged || seatChanged || blockChanged) {
        changes.push({
          type: "seating_update",
          courseCode: newEntry.courseCode || "",
          subject: newEntry.subject || newEntry.courseCode || "",
          examType: newEntry.examType || "Exam",
          date: newEntry.date || "",
          time: newEntry.time || "",
          oldRoom: oldEntry.room || "N/A",
          newRoom: newEntry.room || "N/A",
          oldSeat: oldEntry.seat || "N/A",
          newSeat: newEntry.seat || "N/A",
          oldBlock: oldEntry.block || "N/A",
          newBlock: newEntry.block || "N/A",
          roomChanged,
          seatChanged,
          blockChanged
        });
      }
    } else if (oldEntries.length > 0) {
      changes.push({
        type: "seating_new",
        courseCode: newEntry.courseCode || "",
        subject: newEntry.subject || newEntry.courseCode || "",
        examType: newEntry.examType || "Exam",
        date: newEntry.date || "",
        time: newEntry.time || "",
        room: newEntry.room || "N/A",
        seat: newEntry.seat || "N/A",
        block: newEntry.block || "N/A"
      });
    }
  });

  return changes;
}

export const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const dayAliases = {
  Monday: ["monday", "mon"],
  Tuesday: ["tuesday", "tue", "tues"],
  Wednesday: ["wednesday", "wed"],
  Thursday: ["thursday", "thu", "thur", "thurs"],
  Friday: ["friday", "fri"],
  Saturday: ["saturday", "sat"],
  Sunday: ["sunday", "sun"]
};

function normalize(value = "") {
  return String(value).trim().toLowerCase();
}

function normalizeDayText(value = "") {
  return normalize(value).replace(/[^a-z]/g, " ").replace(/\s+/g, " ").trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesAlias(text, alias) {
  if (!text || !alias) return false;
  return new RegExp(`\\b${escapeRegExp(alias)}\\b`, "i").test(text);
}

function cellHasDay(cell, day) {
  const text = normalizeDayText(cell);
  const aliases = dayAliases[day] || [day.toLowerCase()];
  return aliases.some((alias) => matchesAlias(text, alias));
}

function findDay(cell) {
  for (const day of dayOrder) {
    if (cellHasDay(cell, day)) return day;
  }
  return "";
}

function isSlotValue(value) {
  const text = normalize(value);
  if (!text) return false;
  return text !== "-" && text !== "--" && text !== "na" && text !== "n/a";
}

export function buildWeekSchedule(grid) {
  const schedule = Object.fromEntries(dayOrder.map((day) => [day, []]));
  try {
    if (!Array.isArray(grid) || !grid.length) {
    return { schedule, slots: [], mode: "empty" };
  }

  // Handle case where grid is an array of objects: [{ day, slot, value/courseCode/subject }, ...]
  const firstItem = grid[0];
  if (!Array.isArray(firstItem)) {
    if (firstItem && typeof firstItem === "object") {
      const slotsSet = new Set();
      grid.forEach((item) => {
        if (!item || typeof item !== "object") return;
        const matchedDay = findDay(item.day || item.dayName || item.day_name || "");
        if (matchedDay && schedule[matchedDay]) {
          const slot = item.slot || item.time || item.slotName || "Slot";
          slotsSet.add(slot);
          const value = item.value || item.subject || item.courseCode || item.code || "";
          if (isSlotValue(value)) {
            schedule[matchedDay].push({ slot, value });
          }
        }
      });
      return { schedule, slots: Array.from(slotsSet), mode: "objects" };
    }
    return { schedule, slots: [], mode: "unknown" };
  }

  const headerRow = Array.isArray(firstItem) ? firstItem : [];
  const headerDays = headerRow
    .map((cell, index) => ({ day: findDay(cell), index }))
    .filter((entry) => entry.day);

  if (headerDays.length >= 3) {
    const slots = [];
    grid.slice(1).forEach((row, rowIndex) => {
      if (!Array.isArray(row)) return;
      const slot = row?.[0] || `Slot ${rowIndex + 1}`;
      slots.push(slot);
      headerDays.forEach(({ day, index }) => {
        const value = row?.[index] ?? "";
        if (isSlotValue(value)) {
          schedule[day].push({ slot, value });
        }
      });
    });
    return { schedule, slots, mode: "column" };
  }

  const dayRows = grid
    .map((row, index) => {
      if (!Array.isArray(row)) return null;
      const dayInCol0 = findDay(row?.[0]);
      const dayInCol1 = findDay(row?.[1]);
      if (dayInCol0) return { day: dayInCol0, index, dayCol: 0 };
      if (dayInCol1) return { day: dayInCol1, index, dayCol: 1 };
      return null;
    })
    .filter(Boolean);

  if (dayRows.length >= 3) {
    const firstDayRowIdx = dayRows[0].index;
    const candidateHeaders = grid
      .slice(0, firstDayRowIdx)
      .filter((r) => Array.isArray(r) && r.length > 1);
    const effectiveHeaderRow = candidateHeaders.length
      ? candidateHeaders[candidateHeaders.length - 1]
      : headerRow;

    const dayCol = dayRows[0].dayCol;
    const slots = effectiveHeaderRow
      .slice(dayCol + 1)
      .map((cell, index) => cell || `Slot ${index + 1}`);
    dayRows.forEach(({ day, index }) => {
      const row = Array.isArray(grid[index]) ? grid[index] : [];
      for (let col = dayCol + 1; col < row.length; col += 1) {
        const value = row[col];
        if (isSlotValue(value)) {
          const slotIdx = col - (dayCol + 1);
          schedule[day].push({ slot: slots[slotIdx] || `Slot ${slotIdx + 1}`, value });
        }
      }
    });
    return { schedule, slots, mode: "row" };
  }

    return { schedule, slots: [], mode: "unknown" };
  } catch (err) {
    console.warn("[timetable:build] buildWeekSchedule failed:", err);
    return { schedule, slots: [], mode: "error" };
  }
}

export function getTodayRows(grid, today) {
  if (!Array.isArray(grid) || !grid.length) return [];

  // If grid is an array of objects
  if (!Array.isArray(grid[0]) && typeof grid[0] === "object" && grid[0] !== null) {
    return grid
      .filter((item) => item && typeof item === "object" && cellHasDay(item.day || item.dayName || "", today))
      .map((item) => ({
        slot: item.slot || item.time || "Slot",
        value: item.value || item.subject || item.courseCode || ""
      }))
      .filter((item) => normalize(item.value) && normalize(item.value) !== "-");
  }

  const rowIndex = grid.findIndex((row) => Array.isArray(row) && row.some((cell) => cellHasDay(cell, today)));
  if (rowIndex > 0) {
    const headers = Array.isArray(grid[0]) ? grid[0] : [];
    const row = Array.isArray(grid[rowIndex]) ? grid[rowIndex] : [];
    return row
      .map((cell, index) => ({
        slot: headers[index] || (index === 0 ? "Day" : `Slot ${index}`),
        value: cell
      }))
      .filter((item, index) => index > 0 && normalize(item.value) && normalize(item.value) !== "-");
  }

  const headerRow = Array.isArray(grid[0]) ? grid[0] : [];
  const dayColumnIndex = headerRow.findIndex((cell) => cellHasDay(cell, today));
  if (dayColumnIndex > 0) {
    return grid
      .slice(1)
      .filter((row) => Array.isArray(row))
      .map((row) => ({
        slot: row[0] || "Slot",
        value: row[dayColumnIndex]
      }))
      .filter((item) => normalize(item.value) && normalize(item.value) !== "-");
  }

  return [];
}

import { getHolidayForDate } from "./holidays.js";

export function getCurrentAndNextClass(grid, attendance = [], customSubjectNames = {}, targetDate = new Date()) {
  const now = targetDate instanceof Date ? targetDate : new Date(targetDate);
  const todayHoliday = getHolidayForDate(now);
  if (todayHoliday) {
    return {
      isHoliday: true,
      holiday: todayHoliday,
      present: null,
      next: null,
      remaining: 0
    };
  }

  const today = dayNames[now.getDay()];
  
  const { schedule } = buildWeekSchedule(grid);
  const daysWithData = dayOrder.filter((day) => schedule[day]?.length);
  let todayRows = daysWithData.length ? (schedule[today] || []) : getTodayRows(grid, today);
  todayRows = mergeConsecutiveClasses(todayRows);
  
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  
  let presentClass = null;
  let nextClass = null;
  
  // Sort today's classes by slot start time
  const todayClasses = todayRows.map((item) => {
    const times = getSlotTimeRange(item.slot);

    return {
      ...item,
      times,
      startMinutes: times ? times.startMinutes : 0,
      endMinutes: times ? times.endMinutes : 0
    };
  }).filter(c => c.times).sort((a, b) => a.startMinutes - b.startMinutes);
  
  // Find present class
  presentClass = todayClasses.find(c => currentMinutes >= c.startMinutes && currentMinutes < c.endMinutes) || null;
  
  // Find next class (strict start time after current time)
  nextClass = todayClasses.find(c => c.startMinutes > currentMinutes) || null;
  
  const subjectMap = buildSubjectNameMap(attendance, customSubjectNames);
  
  const formatClassInfo = (classItem) => {
    if (!classItem) return null;
    const { courseCode, classroom, classType, classTypeLabel } = parseCellValue(classItem.value);
    const subjectName = getSubjectDisplayName(courseCode, subjectMap);
    return {
      courseCode,
      classroom,
      classType,
      classTypeLabel,
      subjectName: subjectName || courseCode,
      slot: classItem.slot,
      timeString: classItem.times ? `${classItem.times.start} - ${classItem.times.end}` : "",
      startMinutes: classItem.startMinutes
    };
  };
  
  return {
    present: formatClassInfo(presentClass),
    next: formatClassInfo(nextClass),
    remaining: todayClasses.filter(c => c.startMinutes > currentMinutes).length
  };
}
export function mergeConsecutiveClasses(rows) {
  if (!rows || rows.length === 0) return [];
  const sorted = [...rows].sort((a, b) => {
    const aNum = parseInt(getSlotNumber(a.slot), 10);
    const bNum = parseInt(getSlotNumber(b.slot), 10);
    if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum;
    return 0;
  });
  const merged = [];
  let current = null;
  for (let i = 0; i < sorted.length; i++) {
    const row = sorted[i];
    if (!current) {
      current = { ...row, originalSlots: [row.slot] };
      continue;
    }
    const currParsed = parseCellValue(current.value);
    const rowParsed = parseCellValue(row.value);
    const currSlotNum = parseInt(getSlotNumber(current.originalSlots[current.originalSlots.length - 1]), 10);
    const rowSlotNum = parseInt(getSlotNumber(row.slot), 10);
    const sameRoom = !currParsed.classroom || !rowParsed.classroom || currParsed.classroom === rowParsed.classroom;
    const sameType = !currParsed.classType || !rowParsed.classType || currParsed.classType === rowParsed.classType;
    if (
      currParsed.courseCode === rowParsed.courseCode &&
      currParsed.courseCode !== "" &&
      sameRoom &&
      sameType &&
      Number.isFinite(currSlotNum) &&
      Number.isFinite(rowSlotNum) &&
      rowSlotNum === currSlotNum + 1
    ) {
      current.originalSlots.push(row.slot);
      current.slot = current.originalSlots.join(", ");
    } else {
      merged.push(current);
      current = { ...row, originalSlots: [row.slot] };
    }
  }
  if (current) merged.push(current);
  return merged;
}
