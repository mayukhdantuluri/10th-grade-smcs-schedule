// ===========================================================================
// 1. DYNAMIC DATA LOADER FROM data.json WITH HOLIDAY & EXPIRATION CHECKING
// ===========================================================================

let ANNOUNCEMENTS = [];
let SITE_DATA = {};
const GROUP_COUNT = 8;

function resolveBlockGroups(groups, fallbackFlatList) {
    const result = Array.from({ length: GROUP_COUNT }, () => []);
    if (Array.isArray(groups) && groups.length > 0) {
        for (let i = 0; i < GROUP_COUNT; i++) {
            result[i] = Array.isArray(groups[i]) ? groups[i] : [];
        }
        return result;
    }
    if (Array.isArray(fallbackFlatList) && fallbackFlatList.length > 0) {
        fallbackFlatList.forEach((student, idx) => {
            result[idx % GROUP_COUNT].push(student);
        });
    }
    return result;
}

function renderStackedGroups(containerId, blockLetter, groups) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = "";
    for (let g = 0; g < GROUP_COUNT; g++) {
        const members = groups[g] || [];
        const itemsHtml = members.length
            ? members.map(name => `<li>${name}</li>`).join("")
            : `<li class="empty-group">None</li>`;

        html += `
            <div class="group-block">
                <div class="group-block-title">${blockLetter}${g + 1}</div>
                <ol class="members-list">${itemsHtml}</ol>
            </div>
        `;
    }
    container.innerHTML = html;
}

async function loadSiteData() {
    try {
        let response = await fetch('data.json?v=' + Date.now());
        SITE_DATA = await response.json();

        // Filter out expired announcements based on current time
        const now = new Date();
        ANNOUNCEMENTS = (SITE_DATA.announcements || []).filter(ann => {
            if (!ann.expiresAt) return true;
            let expiryDate = new Date(ann.expiresAt.replace(' ', 'T'));
            return isNaN(expiryDate) || now <= expiryDate;
        });

        // Populate Stacked Block X Groups (X1-X8) & Block Y Groups (Y1-Y8)
        const blockXGroups = resolveBlockGroups(SITE_DATA.blockXGroups, SITE_DATA.blockXMembers);
        const blockYGroups = resolveBlockGroups(SITE_DATA.blockYGroups, SITE_DATA.blockYMembers);
        renderStackedGroups('blockXGroupsContainer', 'X', blockXGroups);
        renderStackedGroups('blockYGroupsContainer', 'Y', blockYGroups);

        // Populate Block Schedule Grid
        if (SITE_DATA.schedule) {
            const scheduleGrid = document.querySelector('.schedule-grid');
            if (scheduleGrid) {
                let gridHTML = `
                    <div class="col-header">Block X</div>
                    <div class="col-header">Period</div>
                    <div class="col-header">Block Y</div>
                `;
                SITE_DATA.schedule.forEach(s => {
                    gridHTML += `
                        <div class="class-cell">
                            <span class="class-title">${s.blockXTitle}</span>
                            <span class="class-room">${s.blockXRoom}</span>
                        </div>
                        <div class="period-num">${s.period}</div>
                        <div class="class-cell">
                            <span class="class-title">${s.blockYTitle}</span>
                            <span class="class-room">${s.blockYRoom}</span>
                        </div>
                    `;
                });
                scheduleGrid.innerHTML = gridHTML;
            }
        }

        // Re-run date check now that data is loaded
        updateDate();

        // Trigger banner once data is loaded
        cycleXboxBanner();
    } catch (e) {
        console.error("Failed to load data.json", e);
    }
}

// ===========================================================================
// 2. LIVE 24-HOUR CLOCK (hh:mm:ss)
// ===========================================================================

function updateClock() {
    const timeDisplay = document.getElementById("timeDisplay");
    if (!timeDisplay) return;

    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    timeDisplay.textContent = `${hours}:${minutes}:${seconds}`;
}

// ===========================================================================
// 3. DATE UPDATER, WEEKENDS & HOLIDAY OVERRIDES
// ===========================================================================

function updateDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    const formattedDateISO = `${year}-${month}-${day}`;
    const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayOfWeekName = daysOfWeek[now.getDay()];

    const dateDisplay = document.getElementById("dateDisplay");
    const dayDisplay = document.getElementById("dayDisplay");

    if (dateDisplay) dateDisplay.textContent = formattedDateISO;
    if (dayDisplay) dayDisplay.textContent = dayOfWeekName;

    const scheduleContainer = document.getElementById("scheduleContainer");
    const noSchoolBanner = document.getElementById("noSchoolBanner");
    const noSchoolReason = document.getElementById("noSchoolReason");

    // Determine if today has no school
    let isNoSchool = (now.getDay() === 0 || now.getDay() === 6);
    let reasonText = "Weekend - No School Today!";

    if (SITE_DATA.forceNoSchool) {
        isNoSchool = true;
        reasonText = "No School Today!";
    } else if (SITE_DATA.noSchoolDates) {
        let matchedHoliday = SITE_DATA.noSchoolDates.find(h => h.date === formattedDateISO);
        if (matchedHoliday) {
            isNoSchool = true;
            reasonText = matchedHoliday.reason || "Holiday - No School Today!";
        }
    }

    if (isNoSchool) {
        if (scheduleContainer) scheduleContainer.style.display = "none";
        if (noSchoolBanner) noSchoolBanner.style.display = "block";
        if (noSchoolReason) noSchoolReason.textContent = reasonText;
    } else {
        if (scheduleContainer) scheduleContainer.style.display = "block";
        if (noSchoolBanner) noSchoolBanner.style.display = "none";
    }
}

// ===========================================================================
// 4. PRECISION TIMED BANNER ANIMATION
// ===========================================================================

let currentAnnouncementIndex = 0;

function cycleXboxBanner() {
    const banner = document.getElementById("xboxBanner");
    const textElement = document.getElementById("xboxText");

    if (!banner || !textElement || ANNOUNCEMENTS.length === 0) return;

    const currentItem = ANNOUNCEMENTS[currentAnnouncementIndex];
    textElement.innerHTML = `
        <div class="xbox-title">${currentItem.title}</div>
        <div class="xbox-detail">${currentItem.detail}</div>
    `;

    banner.style.transition = 'none';
    banner.style.width = 'max-content';
    banner.style.height = 'auto';

    const measuredWidth = banner.getBoundingClientRect().width;
    const measuredHeight = banner.getBoundingClientRect().height;

    const targetWidth = Math.min(measuredWidth, window.innerWidth * 0.96);
    const targetHeight = Math.max(measuredHeight, 62);

    banner.style.width = '50px';
    banner.style.height = '50px';
    banner.style.borderRadius = '25px';
    banner.classList.remove("show-text");
    void banner.offsetWidth;

    banner.style.transition = 'width 0.55s cubic-bezier(0.25, 1, 0.5, 1), height 0.45s cubic-bezier(0.25, 1, 0.5, 1), border-radius 0.45s cubic-bezier(0.25, 1, 0.5, 1)';

    requestAnimationFrame(() => {
        banner.style.width = `${targetWidth}px`;
    });

    setTimeout(() => {
        banner.style.height = `${targetHeight}px`;
        banner.style.borderRadius = `${targetHeight / 2}px`;

        setTimeout(() => {
            banner.classList.add("show-text");
        }, 200);

    }, 100);

    setTimeout(() => {
        banner.classList.remove("show-text");

        setTimeout(() => {
            banner.style.transition = 'height 0.45s cubic-bezier(0.25, 1, 0.5, 1), width 0.55s cubic-bezier(0.25, 1, 0.5, 1), border-radius 0.45s cubic-bezier(0.25, 1, 0.5, 1)';
            banner.style.height = '50px';
            banner.style.borderRadius = '25px';

            setTimeout(() => {
                banner.style.width = '50px';

                setTimeout(() => {
                    currentAnnouncementIndex = (currentAnnouncementIndex + 1) % ANNOUNCEMENTS.length;
                    cycleXboxBanner();
                }, 950);

            }, 100);

        }, 200);

    }, 6500);
}

// ===========================================================================
// 5. INITIALIZATION
// ===========================================================================

document.addEventListener("DOMContentLoaded", () => {
    updateClock();
    updateDate();
    setInterval(updateClock, 1000);
    loadSiteData();
});
