// --- Authenticated Fetch Helper ---
async function authFetch(input, init = {}) {
    const token = localStorage.getItem('token');
    const headers = new Headers(init && init.headers ? init.headers : {});
    if (token) {
        headers.set('Authorization', 'Bearer ' + token);
    }
    return fetch(input, { ...init, headers });
}
// --- UI and Navigation ---

// Navigation history support
let sectionHistory = [];
let currentSectionId = null;
let suppressHistoryChange = false;

function showSection(sectionId) {
    if (!suppressHistoryChange && currentSectionId && currentSectionId !== sectionId) {
        sectionHistory.push(currentSectionId);
    }
    suppressHistoryChange = false;

    // Hide all sections
    const sections = document.querySelectorAll('.section');
    sections.forEach(section => {
        section.style.display = 'none';
    });

    // Remove 'active' from all sidebar cards
    const sidebarCards = document.querySelectorAll('.sidebar-card');
    sidebarCards.forEach(card => card.classList.remove('active'));

    // Show the selected section
    const activeSection = document.getElementById(sectionId);
    if (activeSection) {
        activeSection.style.display = 'block';

        // Always hide welcome message if logged in
        const session = JSON.parse(localStorage.getItem('session') || 'null');
        const token = localStorage.getItem('token');
        const welcomeMessage = document.querySelector('.welcome-message');
        if (token && session && welcomeMessage) welcomeMessage.style.display = 'none';

        // Initialize section-specific functionality
        switch (sectionId) {
            case 'dashboard':
                updatePatientCategorySummary();
                break;
            case 'dataEntry':
                initializeDataEntry();
                break;
            case 'cbhiUtilization':
                initializeCBHIReport();
                break;
            case 'report':
                initializeReportSection();
                break;
            case 'budget':
                initializeBudget();
                break;
            case 'hcf':
                initializeHCF();
                break;
            case 'settings':
                initializeSettings();
                break;
        }
    }

    // Add 'active' to the clicked sidebar card
    const clickedCard = document.querySelector(`.sidebar-card[onclick="showSection('${sectionId}')"]`);
    if (clickedCard) {
        clickedCard.classList.add('active');
    }
    currentSectionId = sectionId;
}

// Add back navigation function
function goBack() {
    if (sectionHistory.length === 0) {
        // Fallback: go to HCF if available, else dashboard
        const fallback = document.getElementById('hcf') ? 'hcf' : 'dashboard';
        suppressHistoryChange = true;
        showSection(fallback);
        return;
    }
    const prev = sectionHistory.pop();
    suppressHistoryChange = true;
    showSection(prev);
}

function applyRolePermissions() {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    const sidebarCards = document.querySelectorAll('.sidebar-card');
    // SuperAdmin (ALL) can see all
    if (session && (session.username === 'AbeTech' || session.role === 'ALL')) {
        sidebarCards.forEach(card => card.style.display = 'block');
        return;
    }
    // FMOH: Show Dashboard, Report, CBHI Utilization, Budget, HCF, Settings, Help (hide Data Entry) — Highest above REGION
    if (session && session.role === 'FMOH') {
        sidebarCards.forEach(card => {
            const section = card.getAttribute('onclick');
            if ([
                "showSection('dashboard')",
                "showSection('report')",
                "showSection('cbhiUtilization')",
                "showSection('budget')",
                "showSection('hcf')",
                "showSection('settings')",
                "showSection('help')"
            ].includes(section)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
        return;
    }
    // PHCU: Show Dashboard, Data Entry, Report, CBHI Utilization, Budget, HCF, Settings, Help
    if (session && session.role === 'PHCU') {
        sidebarCards.forEach(card => {
            const section = card.getAttribute('onclick');
            if ([
                "showSection('dashboard')",
                "showSection('dataEntry')",
                "showSection('report')",
                "showSection('hcf')",
                "showSection('cbhiUtilization')",
                "showSection('budget')",
                "showSection('hcf')",
                "showSection('settings')",
                "showSection('help')"
            ].includes(section)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
        return;
    }
    // ZONE, WOREDA, REGION: Show Dashboard, Report, CBHI Utilization, Budget, HCF, Settings, Help (hide Data Entry)
    if (session && (session.role === 'ZONE' || session.role === 'WOREDA' || session.role === 'REGION')) {
        sidebarCards.forEach(card => {
            const section = card.getAttribute('onclick');
            if ([
                "showSection('dashboard')",
                "showSection('report')",
                "showSection('hcf')",
                "showSection('cbhiUtilization')",
                "showSection('budget')",
                "showSection('hcf')",
                "showSection('settings')",
                "showSection('help')"
            ].includes(section)) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
        return;
    }
    // Default: hide all
    sidebarCards.forEach(card => card.style.display = 'none');
}

function checkLoginState() {
    const sessionStr = localStorage.getItem('session');
    const session = sessionStr ? JSON.parse(sessionStr) : null;
    const token = localStorage.getItem('token');
    const welcomeMessage = document.querySelector('.welcome-message');

    if (token && session) {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('registrationForm').style.display = 'block';
        if (welcomeMessage) welcomeMessage.style.display = 'none';
        showSection('dashboard'); // Always show only dashboard after login
        applyRolePermissions();
        showLoggedInUser();
    } else {
        document.getElementById('loginForm').style.display = 'block';
        document.getElementById('registrationForm').style.display = 'none';
        if (welcomeMessage) welcomeMessage.style.display = '';
        localStorage.removeItem('session');
        localStorage.removeItem('token');
        showLoggedInUser();
    }
}

function setupLogout() {
    const logoutButton = document.getElementById('logoutButton');
    if (logoutButton) {
        logoutButton.addEventListener('click', () => {
            logout();
        });
    } else {
        console.error('Logout button element not found.');
    }
}

function logout() {
    if (!confirm('Are you sure you want to logout?')) {
        return;
    }
    localStorage.removeItem('session');
    localStorage.removeItem('token');
    window.location.reload();
}

// --- Login and Authentication --- 
function showLoginMessage(type, message) {
    let msgDiv = document.getElementById('loginMessage');
    if (!msgDiv) {
        msgDiv = document.createElement('div');
        msgDiv.id = 'loginMessage';
        msgDiv.style.position = 'absolute';
        msgDiv.style.top = '10px';
        msgDiv.style.left = '50%';
        msgDiv.style.transform = 'translateX(-50%)';
        msgDiv.style.zIndex = '1000';
        msgDiv.style.padding = '10px 20px';
        msgDiv.style.borderRadius = '5px';
        msgDiv.style.fontWeight = 'bold';
        document.body.appendChild(msgDiv);
    }
    msgDiv.textContent = message;
    msgDiv.style.background = type === 'success' ? '#4CAF50' : '#d32f2f';
    msgDiv.style.color = '#fff';
    msgDiv.style.display = 'block';
    setTimeout(() => { msgDiv.style.display = 'none'; }, 3000);
}

async function login(event) {
    event.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        if (response.ok && data.success && data.user && data.token) {
            localStorage.setItem('session', JSON.stringify(data.user));
            localStorage.setItem('token', data.token);
            document.getElementById('loginForm').style.display = 'none';
            document.getElementById('registrationForm').style.display = 'block';
            showSection('dashboard'); // Always show only dashboard after login
            applyRolePermissions();
            showLoginMessage('success', 'Login successful!');
            showLoggedInUser();
            return;
        } else {
            showLoginMessage('error', data.error || 'Login failed');
        }
    } catch (error) {
        showLoginMessage('error', 'Login failed. Please try again.');
    }
}

// --- Data Entry and Table Management --- 
let rowCounter = 0;

async function addRow() {
    const tbody = document.getElementById('entryRows');
    tbody.innerHTML = ''; 
    const newRow = document.createElement('tr');
    const currentRowId = `dynamicRow-${rowCounter}`;
    newRow.id = currentRowId;

    newRow.innerHTML = `
        <td><input type="text" class="gregorian-date-field ethiopian-date-picker" required></td>
        <td><input type="text" class="region-field" value="Amhara" readonly></td>
        <td><select class="zone-field" required><option value="">Select Zone</option></select></td>
        <td><select class="woreda-field" id="woredaSelect-${currentRowId}" required><option value="">SELECT WOREDA</option></select></td>
        <td><select class="health-center-field" id="healthCenterSelect-${currentRowId}" required><option value="">SELECT PHCU</option></select></td>
        <td><input type="text" class="kebele-field" placeholder="Enter Kebele" required></td>
        <td><input type="text" class="beneficiaryName-field" required></td>
        <td><select class="sex-field" required><option value="">Select</option><option value="Male">Male</option><option value="Female">Female</option></select></td>
        <td><input type="number" class="age-field" min="0" oninput="validateAge(this)" required></td>
        <td>
            <select class="patient-category-field" onchange="handlePatientCategoryChange(this)" required>
                <option value="">Select Category</option>
                <option value="CBHI_User">CBHI User</option>
                <option value="ANC">ANC</option>
                <option value="DELIVER">DELIVER</option>
                <option value="PNC">PNC</option>
                <option value="Neonatal">Neonatal</option>
                <option value="Staff">Staff</option>
                <option value="Military">Military</option>
                <option value="Aparrent_Student">Aparrent Student</option>
                <option value="Prisoner">Prisoner</option>
                <option value="Family Planning">Family Planning</option>
                <option value="Ca Screening">Ca Screening</option>
                <option value="Car Accident">Car Accident</option>
                <option value="Other Credit">Other Credit</option>
                <option value="Soldier">Soldier</option>
                <option value="Tele Workers">Tele Workers</option>
                <option value="Justice Workers">Justice Workers</option>
                <option value="Electricity Workers">Electricity Workers</option>
            </select>
        </td>
        <td><input type="text" class="cbhi-id-field" disabled></td>
        <td><input type="text" class="mrn-field" pattern="\\d{5,6}" maxlength="6" minlength="5" oninput="validateMRN(this)" required><span id="mrnWarning" style="display:none;color:red;font-weight:bold;"></span></td>
        <td><select class="department-field" required><option value="">Select Department</option><option value="OPD">OPD</option><option value="IPD">IPD</option><option value="<5 OPD"><5 OPD</option><option value="EMERGENCY">EMERGENCY</option><option value="MCH">MCH</option><option value="ART">ART</option><option value="Other">Other</option></select></td>
        <td><input type="text" class="main-dx-field"></td>
        <td>
            <select class="referral-field" required>
                <option value="">Select Referral Status</option>
                <option value="For further treatment and investigation">For further treatment and investigation</option>
                <option value="Due to stock out Services">Due to stock out Services</option>
                <option value="Treated not Refer">Treated not Refer</option>
            </select>
        </td>
    `;
    tbody.appendChild(newRow);

    // Populate zone dropdown
    await fetchAndCacheLocations();
    const zoneSelect = newRow.querySelector('.zone-field');
    zoneSelect.innerHTML = '<option value="">Select Zone</option>';
    const uniqueZones = [...new Set(locations.map(l => l.zone).filter(Boolean))].sort();
    uniqueZones.forEach(zone => {
        const option = document.createElement('option');
        option.value = zone;
        option.textContent = zone;
        zoneSelect.appendChild(option);
    });
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (session && session.role === 'PHCU') {
        // For PHCU users, preselect their zone but keep dropdown enabled
        zoneSelect.value = session.zone || "North Shewa";
        zoneSelect.disabled = false;
    } else if (session && (session.role === 'ZONE' || session.role === 'WOREDA')) {
        zoneSelect.value = session.zone || "North Shewa";
        zoneSelect.disabled = true;
    } else {
        zoneSelect.value = "North Shewa";
        zoneSelect.disabled = false;
    }

    // Set current Ethiopian date as default in the date field
    const dateInput = newRow.querySelector('.gregorian-date-field');
    if (dateInput) {
        const today = new Date();
        const etDate = EthiopianCalendar.gregorianToEthiopian(today.getFullYear(), today.getMonth() + 1, today.getDate());
        dateInput.value = EthiopianCalendar.formatEthiopianDate(etDate.year, etDate.month, etDate.day);
    }

    // Attach 15-day MRN check to the MRN input in the data entry row only
    const mrnInput = newRow.querySelector('.mrn-field');
    const cardConsultationInput = document.getElementById('cardConsultation');
    if (mrnInput && cardConsultationInput && !mrnInput.has15DayListener) {
        // Remove any existing warning div next to cardConsultationInput
        let warningDiv = cardConsultationInput.parentNode.querySelector('#mrn15DayWarning');
        if (warningDiv) warningDiv.remove();
        // Add a new warning div
        warningDiv = document.createElement('div');
        warningDiv.id = 'mrn15DayWarning';
        warningDiv.style.color = 'orange';
        warningDiv.style.fontWeight = 'bold';
        warningDiv.style.marginTop = '4px';
        cardConsultationInput.insertAdjacentElement('beforebegin', warningDiv);

        // Use an inline function to pass the correct arguments
        mrnInput.addEventListener('blur', function() {
            checkMRN15DayOnInput(mrnInput, warningDiv);
        });
        mrnInput.has15DayListener = true;
    }

    const uppercaseFields = newRow.querySelectorAll('.beneficiaryName-field, .cbhi-id-field, .main-dx-field, .kebele-field');
    uppercaseFields.forEach(field => {
        field.addEventListener('input', function() { this.value = this.value.toUpperCase(); });
    });

    await populateLocationDropdowns(newRow);
    initializeEthiopianDatePickers(newRow);
    setupPaymentEventListeners(newRow);
    rowCounter++;
}

// --- Location Data ---
let locations = [];

async function fetchAndCacheLocations() {
        try {
            console.log('[FRONTEND] Fetching locations...');
            const response = await fetch('/api/locations');
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            locations = await response.json();
            console.log(`[FRONTEND] Loaded ${locations.length} locations:`, locations.slice(0, 3));
        } catch (error) {
            console.error('Error fetching locations:', error);
            showToast('Error loading locations: ' + error.message, 'error');
        }
    }

// --- Helper for unique values ---
function unique(arr) {
    return [...new Set(arr.filter(Boolean))];
}

// --- Update populateLocationDropdowns ---
async function populateLocationDropdowns(rowElement, forceSessionLocation = true) {
    console.log('[FRONTEND] populateLocationDropdowns called');
    await fetchAndCacheLocations();
    const zoneSelect = rowElement.querySelector('.zone-field');
    const woredaSelect = rowElement.querySelector('.woreda-field');
    const healthCenterSelect = rowElement.querySelector('.health-center-field');
    const kebeleSelect = rowElement.querySelector('.kebele-field');
    console.log('[FRONTEND] Found elements:', { zoneSelect: !!zoneSelect, woredaSelect: !!woredaSelect, healthCenterSelect: !!healthCenterSelect, kebeleSelect: !!kebeleSelect });
    if (!woredaSelect) {
        console.error('[FRONTEND] woredaSelect not found!');
        return;
    }

    const session = JSON.parse(localStorage.getItem('session') || 'null');
    let filteredLocations = locations;
    let zoneList = [];
    let woredaList = [];
    let phcuList = [];
    
    if (session) {
        if (session.role === 'PHCU') {
            // For PHCU users, show all zones, woredas, and PHCUs but preselect their own values
            zoneList = unique(locations.map(loc => loc.zone).filter(Boolean));
            woredaList = unique(locations.map(loc => loc.woreda ? normalizeWoreda(loc.woreda) : '').filter(Boolean));
            phcuList = unique(locations.map(loc => loc.phcu).filter(Boolean));
        } else if (session.role === 'WOREDA') {
            filteredLocations = locations.filter(loc => loc.woreda && normalizeWoreda(loc.woreda) === normalizeWoreda(session.woreda));
            zoneList = unique(filteredLocations.map(loc => loc.zone).filter(Boolean));
            woredaList = [normalizeWoreda(session.woreda)];
            phcuList = unique(filteredLocations.map(loc => loc.phcu ? loc.phcu : ''));
        } else if (session.role === 'ZONE') {
            filteredLocations = locations.filter(loc => loc.zone === session.zone);
            zoneList = [session.zone];
            woredaList = unique(filteredLocations.map(loc => loc.woreda ? normalizeWoreda(loc.woreda) : ''));
            phcuList = unique(filteredLocations.map(loc => loc.phcu ? loc.phcu : ''));
        } else if (session.role === 'REGION') {
            filteredLocations = locations.filter(loc => loc.region === session.region);
            zoneList = unique(filteredLocations.map(loc => loc.zone).filter(Boolean));
            woredaList = unique(filteredLocations.map(loc => loc.woreda ? normalizeWoreda(loc.woreda) : ''));
            phcuList = unique(filteredLocations.map(loc => loc.phcu ? loc.phcu : ''));
        }
    } else {
        // For non-authenticated users or ALL role, show everything
        zoneList = unique(locations.map(loc => loc.zone).filter(Boolean));
        woredaList = unique(locations.map(loc => loc.woreda ? normalizeWoreda(loc.woreda) : '').filter(Boolean));
        phcuList = unique(locations.map(loc => loc.phcu).filter(Boolean));
    }

    // Populate Zone dropdown
    if (zoneSelect) {
        zoneSelect.innerHTML = '<option value="">SELECT ZONE</option>';
        zoneList.sort().forEach(zone => {
            const option = document.createElement('option');
            option.value = zone;
            option.textContent = zone;
            zoneSelect.appendChild(option);
        });
    }

    // Populate Woreda dropdown
    woredaSelect.innerHTML = '<option value="">SELECT WOREDA</option>';
    woredaList.sort().forEach(woreda => {
        const option = document.createElement('option');
        option.value = woreda;
        option.textContent = woreda;
        woredaSelect.appendChild(option);
    });

    // Populate PHCU dropdown
    healthCenterSelect.innerHTML = '<option value="">SELECT PHCU</option>';
    phcuList.sort().forEach(phcu => {
        const option = document.createElement('option');
        option.value = phcu;
        option.textContent = phcu;
        healthCenterSelect.appendChild(option);
    });

    // Add event listeners for hierarchical dropdown updates
    if (zoneSelect) {
        zoneSelect.addEventListener('change', () => {
            updateWoredaDropdownForZone(zoneSelect.value, woredaSelect, healthCenterSelect, kebeleSelect);
        });
    }
    
    woredaSelect.addEventListener('change', () => {
        updatePhcuDropdownForWoreda(woredaSelect.value, healthCenterSelect, kebeleSelect, zoneSelect ? zoneSelect.value : null);
    });
    
    healthCenterSelect.addEventListener('change', () => {
        populateKebeleDropdown(healthCenterSelect.value, kebeleSelect, woredaSelect.value);
    });
    
    // Initial population
    if (zoneSelect && zoneSelect.value) {
        updateWoredaDropdownForZone(zoneSelect.value, woredaSelect, healthCenterSelect, kebeleSelect);
    } else {
        populateHealthCenterDropdown(woredaSelect.value, healthCenterSelect, kebeleSelect, filteredLocations);
        populateKebeleDropdown(healthCenterSelect.value, kebeleSelect, woredaSelect.value);
    }

    // --- SET DEFAULT VALUES FOR PHCU USERS ---
    if (session && session.role === 'PHCU') {
        // For PHCU users, preselect their values but keep dropdowns enabled
        if (zoneSelect) {
            zoneSelect.value = session.zone || '';
        }
        woredaSelect.value = normalizeWoreda(session.woreda) || '';
        const matchedPhcu = phcuList.find(phcu => normalizePhcuName(phcu) === normalizePhcuName(session.username)) || 
                           phcuList.find(phcu => normalizePhcuName(phcu) === normalizePhcuName(session.phcu)) || 
                           session.phcu || session.username;
        healthCenterSelect.value = matchedPhcu || '';
        
        // Enable all dropdowns for PHCU users
        if (zoneSelect) zoneSelect.disabled = false;
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
        
        if (kebeleSelect) populateKebeleDropdown(matchedPhcu, kebeleSelect, normalizeWoreda(session.woreda));
    } else if (forceSessionLocation && session && session.role === 'WOREDA') {
        woredaSelect.value = normalizeWoreda(session.woreda);
        woredaSelect.disabled = true;
        populateHealthCenterDropdown(normalizeWoreda(session.woreda), healthCenterSelect, kebeleSelect, filteredLocations);
        healthCenterSelect.disabled = false;
    } else {
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    }
}

// --- Update setupCBHILocationFilters ---
async function setupCBHILocationFilters() {
    await fetchAndCacheLocations();
    const zoneSelect = document.getElementById('cbhiZoneSelect');
    const woredaSelect = document.getElementById('cbhiWoredaSelect');
    const healthCenterSelect = document.getElementById('cbhiHealthCenterSelect');
    if (!woredaSelect || !healthCenterSelect) {
        console.error('Dropdown element(s) missing:', { woredaSelect, healthCenterSelect });
        return;
    }
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    let zoneList = [];
    let woredaList = [];
    let phcuList = [];
    
    if (
        (session && session.role === 'ALL') ||
        (session && session.username === 'AbeTech') ||
        (session && session.region && session.region.toUpperCase() === 'AMHARA')
    ) {
        zoneList = unique(locations.map(l => l.zone).filter(Boolean));
        woredaList = unique(locations.map(l => l.woreda).filter(Boolean));
        phcuList = unique(locations.map(l => l.phcu).filter(Boolean));
    } else if (session && session.role === 'ZONE') {
        zoneList = [session.zone];
        woredaList = unique(locations.filter(l => l.zone === session.zone).map(l => l.woreda).filter(Boolean));
        phcuList = unique(locations.filter(l => l.zone === session.zone).map(l => l.phcu).filter(Boolean));
    } else if (session && session.role === 'WOREDA') {
        zoneList = unique(locations.filter(l => l.woreda === session.woreda).map(l => l.zone).filter(Boolean));
        woredaList = [session.woreda];
        phcuList = unique(locations.filter(l => l.woreda === session.woreda).map(l => l.phcu).filter(Boolean));
    } else if (session && session.role === 'PHCU') {
        // For PHCU users, show all zones, woredas, and PHCUs but preselect their values
        zoneList = unique(locations.map(l => l.zone).filter(Boolean));
        woredaList = unique(locations.map(l => l.woreda).filter(Boolean));
        phcuList = unique(locations.map(l => l.phcu).filter(Boolean));
    } else if (session && session.role === 'REGION') {
        zoneList = unique(locations.filter(l => l.region === session.region).map(l => l.zone).filter(Boolean));
        woredaList = unique(locations.filter(l => l.region === session.region).map(l => l.woreda).filter(Boolean));
        phcuList = unique(locations.filter(l => l.region === session.region).map(l => l.phcu).filter(Boolean));
    }
    console.log('Loaded locations:', locations);
    console.log('Session:', session);
    console.log('Zone list:', zoneList);
    console.log('Woreda list:', woredaList);
    
    // Populate Zone dropdown
    if (zoneSelect) {
        zoneSelect.innerHTML = '<option value="">SELECT ZONE</option>';
        zoneList.sort().forEach(zone => {
            const option = document.createElement('option');
            option.value = zone;
            option.textContent = zone;
            zoneSelect.appendChild(option);
        });
    }
    
    // Populate Woreda dropdown
    woredaSelect.innerHTML = '<option value="">SELECT WOREDA</option>';
    woredaList.sort().forEach(woreda => {
        const option = document.createElement('option');
        option.value = woreda;
        option.textContent = woreda;
        woredaSelect.appendChild(option);
    });
    
    // Populate PHCU dropdown
    healthCenterSelect.innerHTML = '<option value="">SELECT PHCU</option>';
    phcuList.sort().forEach(phcu => {
        const option = document.createElement('option');
        option.value = phcu;
        option.textContent = phcu;
        healthCenterSelect.appendChild(option);
    });
    
    // Add event listeners for hierarchical dropdown updates
    if (zoneSelect) {
        zoneSelect.addEventListener('change', () => {
            updateWoredaDropdownForZone(zoneSelect.value, woredaSelect, healthCenterSelect, null);
            updateCBHISelectedLocationDisplay();
        });
    }
    
    woredaSelect.addEventListener('change', () => {
        updatePhcuDropdownForWoreda(woredaSelect.value, healthCenterSelect, null, zoneSelect ? zoneSelect.value : null);
        updateCBHISelectedLocationDisplay();
    });
    
    healthCenterSelect.addEventListener('change', () => {
        updateCBHISelectedLocationDisplay();
    });
    
    // For PHCU users, preselect their values but keep dropdowns enabled
    if (session && session.role === 'PHCU') {
        if (zoneSelect) {
            zoneSelect.value = session.zone || '';
        }
        woredaSelect.value = session.woreda || '';
        healthCenterSelect.value = session.phcu || session.username || '';
        
        // Enable all dropdowns for PHCU users
        if (zoneSelect) zoneSelect.disabled = false;
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    }
    
    // Initialize display
    updateCBHISelectedLocationDisplay();
    
    // Add event listeners to update date range display when dates change
    const cbhiStartDate = document.getElementById('cbhiStartDate');
    const cbhiEndDate = document.getElementById('cbhiEndDate');
    if (cbhiStartDate && cbhiEndDate) {
        const updateDateRangeDisplay = () => {
            const startDate = cbhiStartDate.value;
            const endDate = cbhiEndDate.value;
            if (startDate && endDate) {
                const startGregorian = ethiopianToGregorian(startDate);
                const endGregorian = ethiopianToGregorian(endDate);
                console.log('Current CBHI date range:', {
                    ethiopian: `${startDate} to ${endDate}`,
                    gregorian: `${startGregorian} to ${endGregorian}`
                });
                
                // Validate and auto-correct invalid date ranges
                if (startGregorian && endGregorian && startGregorian > endGregorian) {
                    console.log('Invalid date range detected, auto-correcting...');
                    // Swap the dates
                    cbhiStartDate.value = endDate;
                    cbhiEndDate.value = startDate;
                    showToast('Date range auto-corrected: start date was after end date', 'warning');
                }
            }
        };
        
        cbhiStartDate.addEventListener('change', updateDateRangeDisplay);
        cbhiEndDate.addEventListener('change', updateDateRangeDisplay);
        updateDateRangeDisplay(); // Initial display
    }
}

// --- Update setupPatientReportFilters ---
async function setupPatientReportFilters() {
    await fetchAndCacheLocations();
    const zoneSelect = document.getElementById('reportZoneSelect');
    const woredaSelect = document.getElementById('reportWoredaSelect');
    const healthCenterSelect = document.getElementById('reportHealthCenterSelect');
    if (!zoneSelect || !woredaSelect || !healthCenterSelect) {
        console.error('Dropdown element(s) missing:', { zoneSelect, woredaSelect, healthCenterSelect });
        return;
    }
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    zoneSelect.innerHTML = '';
    const uniqueZones = [...new Set(locations.map(l => l.zone && l.zone.trim()).filter(Boolean))].sort();
    uniqueZones.forEach(zone => {
        const option = document.createElement('option');
        option.value = zone;
        option.textContent = zone;
        zoneSelect.appendChild(option);
    });

    // Helper to update woreda dropdown based on selected zone(s)
    function updateWoredaDropdown() {
        const selectedZones = Array.from(zoneSelect.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
        const filteredWoredas = unique(locations
            .filter(l => selectedZones.length === 0
                ? (session && session.role === 'REGION' ? l.region === session.region : true)
                : selectedZones.includes(l.zone && l.zone.trim()))
            .map(l => l.woreda && l.woreda.trim())
            .filter(Boolean)
        ).sort();
        woredaSelect.innerHTML = '';
        filteredWoredas.forEach(woreda => {
            const option = document.createElement('option');
            option.value = woreda;
            option.textContent = woreda;
            woredaSelect.appendChild(option);
        });
        healthCenterSelect.innerHTML = '';
    }

    // Helper to update PHCU dropdown based on selected woreda(s)
    function updatePhcuDropdown() {
        const selectedZones = Array.from(zoneSelect.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
        const selectedWoredas = Array.from(woredaSelect.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
        const filteredPhcus = unique(locations
            .filter(l =>
                (selectedZones.length === 0
                    ? (session && session.role === 'REGION' ? l.region === session.region : true)
                    : selectedZones.includes(l.zone && l.zone.trim())) &&
                (selectedWoredas.length === 0 ? true : selectedWoredas.includes(l.woreda && l.woreda.trim()))
            )
            .map(l => l.phcu && l.phcu.trim())
            .filter(Boolean)
        ).sort();
        healthCenterSelect.innerHTML = '';
        filteredPhcus.forEach(phcu => {
            const option = document.createElement('option');
            option.value = phcu;
            option.textContent = phcu;
            healthCenterSelect.appendChild(option);
        });
    }

    // Attach event listeners for dependent dropdowns
    zoneSelect.addEventListener('change', () => {
        updateWoredaDropdown();
    });
    woredaSelect.addEventListener('change', () => {
        updatePhcuDropdown();
    });

    // Initial population based on user role
    if (session && session.role === 'REGION') {
        // Only region is fixed (if present in UI), all other filters are enabled and dependent
        // No pre-selection, let user filter interactively
        updateWoredaDropdown();
        updatePhcuDropdown();
        zoneSelect.disabled = false;
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    } else if (session && session.role === 'ZONE') {
        zoneSelect.value = session.zone || '';
        zoneSelect.disabled = true;
        updateWoredaDropdown();
        const filteredWoredas = unique(locations.filter(l => l.zone === session.zone).map(l => l.woreda && l.woreda.trim()));
        for (let i = 0; i < woredaSelect.options.length; i++) {
            if (filteredWoredas.includes(woredaSelect.options[i].value)) {
                woredaSelect.options[i].selected = true;
            }
        }
        updatePhcuDropdown();
        const filteredPhcus = unique(locations.filter(l => l.zone === session.zone).map(l => l.phcu && l.phcu.trim()));
        for (let i = 0; i < healthCenterSelect.options.length; i++) {
            if (filteredPhcus.includes(healthCenterSelect.options[i].value)) {
                healthCenterSelect.options[i].selected = true;
            }
        }
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    } else if (session && session.role === 'WOREDA') {
        zoneSelect.value = session.zone || '';
        zoneSelect.disabled = true;
        updateWoredaDropdown();
        woredaSelect.innerHTML = '';
        const woredaOption = document.createElement('option');
        woredaOption.value = session.woreda;
        woredaOption.textContent = session.woreda;
        woredaOption.selected = true;
        woredaSelect.appendChild(woredaOption);
        woredaSelect.disabled = true;
        updatePhcuDropdown();
        const filteredPhcus = unique(locations.filter(l => l.woreda === session.woreda).map(l => l.phcu && l.phcu.trim()));
        for (let i = 0; i < healthCenterSelect.options.length; i++) {
            if (filteredPhcus.includes(healthCenterSelect.options[i].value)) {
                healthCenterSelect.options[i].selected = true;
            }
        }
        healthCenterSelect.disabled = false;
    } else if (session && session.role === 'PHCU') {
        zoneSelect.value = session.zone || '';
        zoneSelect.disabled = true;
        woredaSelect.innerHTML = '';
        const woredaOption = document.createElement('option');
        woredaOption.value = session.woreda;
        woredaOption.textContent = session.woreda;
        woredaOption.selected = true;
        woredaSelect.appendChild(woredaOption);
        woredaSelect.disabled = true;
        healthCenterSelect.innerHTML = '';
        const phcuOption = document.createElement('option');
        phcuOption.value = session.phcu;
        phcuOption.textContent = session.phcu;
        phcuOption.selected = true;
        healthCenterSelect.appendChild(phcuOption);
        healthCenterSelect.disabled = true;
    } else {
        // Default logic for other roles
        zoneSelect.disabled = false;
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    }
}

// --- Save/Update/Delete ---
async function saveData(event) {
    event.preventDefault();
    const patientData = getFormDataFromUI();
    if (!patientData) return;

    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'PHCU') {
        showToast('Only PHCU users can submit data.', 'error');
        return;
    }

    try {
        const response = await fetch('/api/patient_data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...patientData, requester: session.username }),
        });
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to save patient data');
        }
        showToast('Data saved successfully!', 'success');
        clearDataEntryForm();
    } catch (error) {
        console.error('Error saving patient data:', error);
        showToast(`Error: ${error.message}`, 'error');
    }
}

async function updatePatient() {
    const patientId = document.getElementById('cbhiForm').dataset.patientId;
    if (!patientId) return alert('No patient selected for update.');
    
    const patientData = getFormDataFromUI();
    if (!patientData) return;

    try {
        const response = await fetch(`/api/patient_data/${patientId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patientData),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Failed to update');
        alert('Patient data updated successfully!');
        clearDataEntryForm();
    } catch (error) {
        console.error('Error updating patient data:', error);
        alert(`Error: ${error.message}`);
    }
}

async function deletePatient() {
    const patientId = document.getElementById('cbhiForm').dataset.patientId;
    if (!patientId) return alert('No patient selected for deletion.');
    if (!confirm('Are you sure you want to delete this patient record?')) return;

    try {
        const response = await fetch(`/api/patient_data/${patientId}`, {
            method: 'DELETE',
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Failed to delete');
        alert('Patient data deleted successfully!');
        clearDataEntryForm();
    } catch (error) {
        console.error('Error deleting patient data:', error);
        alert(`Error: ${error.message}`);
    }
}


// --- Search and Populate ---
async function searchPatientByMRN() {
    const mrnInput = document.getElementById('mrn');
    const mrn = mrnInput.value.trim();
    if (!mrn) return alert('Please enter an MRN to search.');
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    const requester = session ? session.username : '';
    try {
        const response = await fetch(`/api/patient_data/search?mrn=${encodeURIComponent(mrn)}&requester=${encodeURIComponent(requester)}`);
        const searchResultsDiv = document.getElementById('dataEntrySearchResults');
        
        if (!response.ok) {
           throw new Error('Search failed');
        }

        const patientVisits = await response.json();
        if (patientVisits.length === 0) {
            searchResultsDiv.innerHTML = `<div class="no-mrn-message" style="color: red; font-weight: bold; padding: 16px;">No data found with this MRN.</div>`;
            setDataEntryButtonVisibility('add');
            return;
        }
        let tableHtml = `
            <div class="patient-visits-table">
                <h3>Patient Visit History (MRN: ${mrn})</h3>
                <p>Total visits: ${patientVisits.length}</p>
                <table>
                    <thead><tr><th>Visit Date</th><th>Name</th><th>Department</th><th>DX</th><th>Total</th><th>Action</th></tr></thead>
                    <tbody>`;
            patientVisits.forEach(visit => {
                tableHtml += `
                    <tr>
                        <td>${gregorianToEthiopian(visit.date)}</td>
                        <td>${visit.name_of_beneficiary || 'N/A'}</td>
                        <td>${visit.department || 'N/A'}</td>
                        <td>${visit.main_dx || 'N/A'}</td>
                        <td>${formatCurrency(visit.total || 0)}</td>
                        <td><button onclick="loadVisitDetails('${visit.id}')">View</button></td>
                    </tr>`;
            });
        tableHtml += `</tbody></table></div>`;
        searchResultsDiv.innerHTML = tableHtml;
        setDataEntryButtonVisibility('add');
    } catch (error) {
        console.error('Error searching patient:', error);
        document.getElementById('dataEntrySearchResults').innerHTML = '<span style="color: red;">An error occurred.</span>';
        clearDataEntryForm();
    }
}

async function loadVisitDetails(visitId) {
    try {
        const response = await fetch(`/api/patient_data/${visitId}`);
        if (!response.ok) throw new Error('Failed to fetch visit details');
        
        const patientData = await response.json();
        document.getElementById('cbhiForm').dataset.patientId = patientData.id;
        
        await addRow(); 
        const entryRow = document.querySelector('#entryRows tr');
        await setLocationDropdowns(entryRow, patientData.woreda, patientData.health_center, patientData.kebele, patientData.zone, patientData.region);
        
        populateFormWithData(patientData);
        // Show update/delete buttons after loading details with a small delay to ensure DOM is ready
        setTimeout(() => {
            setDataEntryButtonVisibility('edit');
            console.log('[DEBUG] Button visibility set to EDIT mode after loading visit details');
        }, 100);
    } catch (error) {
        console.error('Error loading visit details:', error);
        alert('Error loading visit details.');
    }
}

// --- Report Generation ---
async function generateCBHIReport() {
    const zone = document.getElementById('cbhiZoneSelect') ? document.getElementById('cbhiZoneSelect').value : '';
    const woreda = document.getElementById('cbhiWoredaSelect').value;
    const healthCenters = getSelectedOptions(document.getElementById('cbhiHealthCenterSelect'));
    const ethiopianStartDate = document.getElementById('cbhiStartDate').value;
    const ethiopianEndDate = document.getElementById('cbhiEndDate').value;
    const normECStart = normalizeEthiopianDateString(ethiopianStartDate);
    const normECEnd = normalizeEthiopianDateString(ethiopianEndDate);
    const startDate = ethiopianToGregorian(normECStart);
    const endDate = ethiopianToGregorian(normECEnd);

    console.log('CBHI Report Date Debug:', { ethiopianStartDate, ethiopianEndDate, startDate, endDate });

    if (!ethiopianStartDate || !ethiopianEndDate) {
        return showToast('Please select both start and end dates.', 'error');
    }
    if (!startDate || !endDate) {
        return showToast('Invalid date format. Please check your date selections.', 'error');
    }
    if (!validateDateRange(ethiopianStartDate, ethiopianEndDate)) {
        return showToast('Invalid date range. Start date must be before or equal to end date.', 'error');
    }

    const session = JSON.parse(localStorage.getItem('session') || 'null');
    const requester = session ? session.username : '';
    const params = new URLSearchParams({ dateMode: 'EC', startDate, endDate, startEC: normECStart, endEC: normECEnd, woreda, requester });
    if (zone) params.append('zone', zone);
    if (healthCenters.length > 0) params.append('healthCenter', healthCenters.join(','));
    const apiUrl = `/api/reports/cbhi-utilization?${params}`;

    showCbhiLoading();
    try {
        const response = await fetch(apiUrl);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const reportData = await response.json();
        displayCbhiUtilizationReport(reportData);
    } catch (error) {
        console.error('Error generating CBHI report:', error);
        document.getElementById('cbhiUtilizationReport').innerHTML = `<div class="error-message">Error loading report.</div>`;
    } finally {
        hideCbhiLoading();
    }
}

async function generateReport() {
    showLoading();
    try {
        const ethiopianStartDate = document.getElementById('reportStartDate').value;
        const ethiopianEndDate = document.getElementById('reportEndDate').value;
        const dateMode = (document.getElementById('reportDateMode')?.value) || 'EC';
        const normECStart = normalizeEthiopianDateString(ethiopianStartDate);
        const normECEnd = normalizeEthiopianDateString(ethiopianEndDate);
        const startDate = ethiopianToGregorian(normECStart);
        const endDate = ethiopianToGregorian(normECEnd);
        const zone = getSelectedOptions(document.getElementById('reportZoneSelect')).join(',');
        const woreda = getSelectedOptions(document.getElementById('reportWoredaSelect')).join(',');
        const healthCenters = getSelectedOptions(document.getElementById('reportHealthCenterSelect'));
        const category = document.getElementById('reportCategorySelect').value;
        const session = JSON.parse(localStorage.getItem('session') || 'null');
        const requester = session ? session.username : '';

        // Hide any GC preview label
        const preview = document.getElementById('reportDatePreview');
        if (preview) preview.textContent = '';

        console.log('Patient Report Date Debug:', {
            ethiopianStartDate,
            ethiopianEndDate,
            startDate,
            endDate
        });
        
        if (!ethiopianStartDate || !ethiopianEndDate) {
            hideLoading();
            return showToast('Please select both start and end dates.', 'error');
        }
        
        if (!startDate || !endDate) {
            hideLoading();
            return showToast('Invalid date format. Please check your date selections.', 'error');
        }
        
        // Validate that start date is before or equal to end date
        if (!validateDateRange(ethiopianStartDate, ethiopianEndDate)) {
            hideLoading();
            return showToast('Invalid date range. Start date must be before or equal to end date.', 'error');
        }
        
        // Send both: Gregorian for fallback + explicit Ethiopian as startEC/endEC
        const params = { dateMode, startDate, endDate, startEC: normECStart, endEC: normECEnd, requester };
        if (zone) params.zone = zone;
        if (woreda) params.woreda = woreda;
        if (healthCenters.length > 0) params.healthCenter = healthCenters.join(',');
        if (category && category !== '' && category !== 'All Categories') {
            params.category = category;
        }
        const apiUrl = `/api/reports/detailed?${new URLSearchParams(params)}`;
        console.log('[PATIENT REPORT] API URL:', apiUrl);
        const response = await fetch(apiUrl);
        const data = await response.json();
        console.log('[PATIENT REPORT] Response:', data);
        if (!response.ok) {
            let errorData;
            try {
                errorData = data;
            } catch (e) {
                throw new Error('Failed to generate report (server error or not found)');
            }
            throw new Error(errorData.error || 'Failed to generate report');
        }
        displayReport(data.data, data.totals);
    } catch (error) {
        console.error('Error generating report:', error);
        document.getElementById('reportTableBody').innerHTML = `<tr><td colspan="22" class="error-message">${error.message}</td></tr>`;
        resetTotals();
    } finally {
        hideLoading();
    }
}

// --- DOMContentLoaded and Initializers ---
document.addEventListener('DOMContentLoaded', () => {
    // Set all <input type='date'> fields to today's date
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;
    document.querySelectorAll('input[type="date"]').forEach(input => {
        input.value = todayStr;
    });

    // Set reportStartDate and reportEndDate to a proper date range
    const etToday = EthiopianCalendar.getCurrentEthiopianDate();
    
    // Calculate 1 month ago for start date
    let startYear = etToday.year;
    let startMonth = etToday.month - 1;
    let startDay = etToday.day;
    
    if (startMonth <= 0) {
        startMonth = 12;
        startYear--;
    }
    
    const reportStartDate = document.getElementById('reportStartDate');
    const reportEndDate = document.getElementById('reportEndDate');
    
    if (reportStartDate) {
        reportStartDate.value = EthiopianCalendar.formatEthiopianDate(startYear, startMonth, startDay);
    }
    if (reportEndDate) {
        reportEndDate.value = EthiopianCalendar.formatEthiopianDate(etToday.year, etToday.month, etToday.day);
    }

    // This listener should be the single entry point for initialization
    try {
        // Initialize all Ethiopian date pickers in the document
        initializeEthiopianDatePickers(document);
        
        const loginForm = document.getElementById('loginForm');
        if(loginForm) loginForm.addEventListener('submit', login);

        checkLoginState();
        setupLogout();
        
        // Setup for sections that might be shown immediately
        if (document.getElementById('registrationForm').style.display === 'block') {
            initializeDataEntry();
            initializeReportSection();
            initializeCBHIReport();
            initializeSettings();
            initializeBudget();
        }
        
        const genBtn = document.getElementById('generateReportBtn');
        const expBtn = document.getElementById('exportReportBtn');
        if (genBtn) genBtn.addEventListener('click', generateReport);
        if (expBtn) expBtn.addEventListener('click', exportToExcel);

        // Ensure Patient Detailed Report date pickers are initialized
        // (Redundant now, but kept for clarity)
        initializeEthiopianDatePickers(document.getElementById('report'));
        const preview = document.getElementById('reportDatePreview');
        if (preview) preview.textContent = '';

        // Setup payment event listeners for automatic total calculation
        setupPaymentEventListeners();

        // Collapsible user group sections
        document.querySelectorAll('.user-group-header.collapsible').forEach(header => {
            header.addEventListener('click', function() {
                console.log('Header clicked:', this.textContent); // Debug log
                this.classList.toggle('active');
                const content = this.nextElementSibling;
                if (content) {
                    content.classList.toggle('collapsed');
                    console.log('Toggled collapsed for:', content); // Debug log
                } else {
                    console.warn('No nextElementSibling for header:', this.textContent); // Debug log
                }
            });
        });

        // Setup Clear Form button for Data Entry
        const clearBtn = document.getElementById('clearDataEntryButton');
        if (clearBtn) {
            clearBtn.addEventListener('click', clearDataEntryForm);
        }

        // Ensure report filters are always initialized
        initializeReportSection();
        initializeCBHIReport();

        // Backup Restore logic
        const browseBackupBtn = document.getElementById('browseBackupBtn');
        const backupFileInput = document.getElementById('backupFileInput');
        if (browseBackupBtn && backupFileInput) {
            browseBackupBtn.onclick = () => backupFileInput.click();
            backupFileInput.onchange = async function() {
                const file = this.files[0];
                if (!file) return;
                const formData = new FormData();
                formData.append('backup', file);
                try {
                    const response = await fetch('/api/restore-upload', {
                        method: 'POST',
                        body: formData
                    });
                    const result = await response.json();
                    if (result.success) {
                        alert('Backup restored successfully! Please restart the application.');
                    } else {
                        alert('Failed to restore backup: ' + (result.message || result.error));
                    }
                } catch (e) {
                    alert('Error uploading backup: ' + e.message);
                }
            };
        }

        // Backup Now logic
        const backupNowBtn = document.getElementById('backupNowBtn');
        if (backupNowBtn) {
            backupNowBtn.onclick = async () => {
                try {
                    const response = await fetch('/api/backup', { method: 'POST' });
                    const result = await response.json();
                    if (result.success) {
                        alert('Backup created successfully!');
                    } else {
                        alert('Failed to create backup: ' + (result.message || result.error));
                    }
                } catch (e) {
                    alert('Error creating backup: ' + e.message);
                }
            };
        }

        // Add User Modal logic
        const addUserBtn = document.getElementById('addUserBtn');
        if (addUserBtn) {
            const session = JSON.parse(localStorage.getItem('session') || 'null');
            if (!(session && (session.role === 'REGION' || session.username === 'AbeTech'))) {
                addUserBtn.style.display = 'none';
            }
        }
        const addUserModal = document.getElementById('addUserModal');
        const addUserForm = document.getElementById('addUserForm');
        const cancelAddUser = document.getElementById('cancelAddUser');
        if (addUserBtn && addUserModal && addUserForm && cancelAddUser) {
            addUserBtn.onclick = () => {
                const session = JSON.parse(localStorage.getItem('session') || 'null');
                if (session && (session.role === 'REGION' || session.username === 'AbeTech')) {
                    addUserModal.style.display = 'flex';
                } else {
                    showToast('Only REGION or AbeTech can add users.', 'error');
                }
            };
            cancelAddUser.onclick = () => {
                addUserModal.style.display = 'none';
                addUserForm.reset();
            };
            addUserForm.onsubmit = async (e) => {
                e.preventDefault();
                const session = JSON.parse(localStorage.getItem('session') || 'null');
                const username = document.getElementById('newUsername').value.trim();
                const password = document.getElementById('newPassword').value;
                const role = document.getElementById('newRole').value;
                const region = document.getElementById('newRegion').value.trim();
                const zone = document.getElementById('newZone').value.trim();
                const woreda = document.getElementById('newWoreda').value.trim();
                const phcu = document.getElementById('newPhcu').value.trim();
                if (!username || !password || !role) {
                    showToast('Username, password, and role are required.', 'error');
                    return;
                }
                try {
                    const response = await fetch('/api/users', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, password, role, region, zone, woreda, phcu, requester: session.username })
                    });
                    const result = await response.json();
                    if (response.ok && result.success) {
                        showToast('User added successfully!', 'success');
                        addUserModal.style.display = 'none';
                        addUserForm.reset();
                        populateUserList();
                    } else {
                        showToast(result.error || 'Failed to add user', 'error');
                    }
                } catch (err) {
                    showToast('Failed to add user', 'error');
                }
            };
        }

        // Setup HCF button handlers
        const hcfDataEntryBtn = document.getElementById('hcfDataEntryBtn');
        const hcfReportBtn = document.getElementById('hcfReportBtn');
        const hcfContent = document.getElementById('hcfContent');

        if (hcfDataEntryBtn) {
            hcfDataEntryBtn.addEventListener('click', () => {
                // Show HCF Data Entry interface with Budget button
                hcfContent.innerHTML = `
                    <div class="hcf-data-entry-section">
                        <h3>HCF Data Entry</h3>
                        <div class="hcf-actions" style="margin-bottom: 1rem; display: flex; gap: .75rem;">
                            <button id="hcfBudgetBtn" class="btn btn-warning" onclick="showSection('budget')">Budget</button>
                        </div>
                        <div class="hcf-data-entry-content">
                            <p>HCF Data Entry functionality will be implemented here.</p>
                        </div>
                    </div>
                `;
            });
        }


    } catch (error) {
        console.error('Error during DOMContentLoaded:', error);
    }

    // User Management section role-based visibility
    const userManagementSection = document.querySelector('.user-management');
    let session = JSON.parse(localStorage.getItem('session') || 'null');
    console.log('[DEBUG] Session object:', session);
    // Treat 'Amhara' as REGION for user management
    if (session && session.role === 'Amhara') session.role = 'REGION';
    if (userManagementSection) {
        if (!(session && (session.role === 'REGION' || session.username === 'AbeTech'))) {
            userManagementSection.style.display = 'none';
        } else {
            userManagementSection.style.display = 'block';
        }
    }
});

// --- FORM HELPERS ---

function getFormDataFromUI() {
    const entryRow = document.querySelector('#entryRows tr');
    if (!entryRow) {
        showToast('Data entry form not found.', 'error');
        return null;
    }
    const ethiopianDateInput = entryRow.querySelector('.gregorian-date-field').value;
// Convert to Gregorian date (yyyy-mm-dd)
const gregorianDate = ethiopianToGregorian(ethiopianDateInput);
console.log('[DATA ENTRY] Ethiopian date entered:', ethiopianDateInput);
console.log('[DATA ENTRY] Gregorian date stored:', gregorianDate);
   
        const requiredFields = {
        date: gregorianDate,
        ethiopian_date: ethiopianDateInput,
        name_of_beneficiary: entryRow.querySelector('.beneficiaryName-field').value.trim(),
        sex: entryRow.querySelector('.sex-field').value,
        age: parseInt(entryRow.querySelector('.age-field').value.trim(), 10),
        patient_category: entryRow.querySelector('.patient-category-field').value,
        mrn: entryRow.querySelector('.mrn-field').value.trim(),
        department: entryRow.querySelector('.department-field').value,
        main_dx: entryRow.querySelector('.main-dx-field').value.trim(),
        referral: entryRow.querySelector('.referral-field').value,
        kebele: entryRow.querySelector('.kebele-field').value,
        woreda: entryRow.querySelector('.woreda-field').value,
        health_center: entryRow.querySelector('.health-center-field').value,
    };
    // Map for user-friendly field names
    const fieldNames = {
        date: 'Date',
        name_of_beneficiary: 'Name of Beneficiary',
        sex: 'Sex',
        age: 'Age',
        patient_category: 'Patient Category',
        mrn: 'MRN',
        department: 'Department',
        main_dx: 'Main Diagnosis',
        referral: 'Referral',
        kebele: 'Kebele',
        woreda: 'Woreda',
        health_center: 'PHCU/Health Center',
    };
    for(const [key, value] of Object.entries(requiredFields)) {
        if (!value && value !== 0) {
            showToast(`${fieldNames[key]} field is missing.`, 'error');
            return null;
        }
    }
    if (requiredFields.patient_category === 'CBHI_User' && !entryRow.querySelector('.cbhi-id-field').value.trim()) {
        showToast('Please enter CBHI ID for CBHI Users.', 'error');
        return null;
    }
    if (!requiredFields.patient_category || requiredFields.patient_category === 'Unknown') {
        showToast('Please select a valid patient category.', 'error');
        return null;
    }
    return {
        ...requiredFields,
        ethiopian_date: ethiopianDateInput,
        zone: entryRow.querySelector('.zone-field').value,
        cbhi_id_number: entryRow.querySelector('.cbhi-id-field').value.trim(),
        card_consultation: parseFloat(document.getElementById('cardConsultation').value) || 0,
        medicines: parseFloat(document.getElementById('medicines').value) || 0,
        laboratory: parseFloat(document.getElementById('laboratory').value) || 0,
        imaging: parseFloat(document.getElementById('imaging').value) || 0,
        medical: parseFloat(document.getElementById('medical').value) || 0,
        bed_including_food: parseFloat(document.getElementById('bedFood').value) || 0,
        other: parseFloat(document.getElementById('other').value) || 0,
        total: parseFloat(document.getElementById('total').value) || 0,
    };
}

function populateFormWithData(patientData) {
    const entryRow = document.querySelector('#entryRows tr');
    if (!entryRow) return;

    if (patientData.date) entryRow.querySelector('.gregorian-date-field').value = gregorianToEthiopian(patientData.date);
    entryRow.querySelector('.beneficiaryName-field').value = patientData.name_of_beneficiary || '';
    entryRow.querySelector('.sex-field').value = patientData.sex || '';
    entryRow.querySelector('.age-field').value = patientData.age || '';
    entryRow.querySelector('.patient-category-field').value = patientData.patient_category || '';
    entryRow.querySelector('.cbhi-id-field').value = patientData.cbhi_id_number || '';
    entryRow.querySelector('.mrn-field').value = patientData.mrn || '';
    entryRow.querySelector('.department-field').value = patientData.department || '';
    entryRow.querySelector('.main-dx-field').value = patientData.main_dx || '';
    entryRow.querySelector('.referral-field').value = patientData.referral || '';
    
    handlePatientCategoryChange(entryRow.querySelector('.patient-category-field'));
    // Repopulate all location dropdowns with all options and set/disable based on user role
    populateLocationDropdowns(entryRow, false).then(() => {
        const session = JSON.parse(localStorage.getItem('session') || 'null');
        entryRow.querySelector('.region-field').value = patientData.region || '';
        entryRow.querySelector('.zone-field').value = patientData.zone || '';
        if (session && session.role === 'PHCU') {
            entryRow.querySelector('.woreda-field').value = session.woreda || '';
            entryRow.querySelector('.woreda-field').disabled = true;
            entryRow.querySelector('.health-center-field').value = session.phcu || '';
            entryRow.querySelector('.health-center-field').disabled = true;
        } else {
            entryRow.querySelector('.woreda-field').value = patientData.woreda || '';
            entryRow.querySelector('.woreda-field').disabled = false;
            entryRow.querySelector('.health-center-field').value = patientData.health_center || '';
            entryRow.querySelector('.health-center-field').disabled = false;
        }
        entryRow.querySelector('.kebele-field').value = patientData.kebele || '';
    });

    document.getElementById('cardConsultation').value = patientData.card_consultation || 0;
    document.getElementById('medicines').value = patientData.medicines || 0;
    document.getElementById('laboratory').value = patientData.laboratory || 0;
            document.getElementById('imaging').value = patientData.imaging || 0;
    document.getElementById('medical').value = patientData.medical || 0;
    document.getElementById('bedFood').value = patientData.bed_including_food || 0;
    document.getElementById('other').value = patientData.other || 0;
    calculateTotal();
    // Store registration date in row dataset if available
    if (entryRow && patientData.registration_date) {
        entryRow.dataset.registrationDate = patientData.registration_date;
    }
    // check15DaysNotificationInForm(); // Removed to fix ReferenceError
}

function clearDataEntryForm() {
    document.getElementById('cbhiForm').reset();
    document.getElementById('dataEntrySearchResults').innerHTML = '';
    document.getElementById('cbhiForm').dataset.patientId = '';
    addRow();
    // Hide update/delete, show add/clear
    setDataEntryButtonVisibility('add');
}

// Helper to strictly control button visibility
function setDataEntryButtonVisibility(mode) {
    // mode: 'add' or 'edit'
    const saveBtn = document.querySelector('#cbhiForm button[type="submit"]');
    const clearBtn = document.getElementById('clearDataEntryButton');
    const updateBtn = document.getElementById('updatePatientButton');
    const deleteBtn = document.getElementById('deletePatientButton');
    
    console.log('[DEBUG] setDataEntryButtonVisibility', mode, {
        saveBtn: saveBtn ? 'found' : 'not found',
        clearBtn: clearBtn ? 'found' : 'not found', 
        updateBtn: updateBtn ? 'found' : 'not found',
        deleteBtn: deleteBtn ? 'found' : 'not found'
    });
    
    if (mode === 'add') {
        // Show Save and Clear buttons, hide Update and Delete
        if (saveBtn) {
            saveBtn.style.display = 'inline-block';
            saveBtn.style.visibility = 'visible';
            saveBtn.classList.remove('button-hidden');
            saveBtn.classList.add('button-visible');
        }
        if (clearBtn) {
            clearBtn.style.display = 'inline-block';
            clearBtn.style.visibility = 'visible';
            clearBtn.classList.remove('button-hidden');
            clearBtn.classList.add('button-visible');
        }
        if (updateBtn) {
            updateBtn.style.display = 'none';
            updateBtn.style.visibility = 'hidden';
            updateBtn.classList.remove('button-visible');
            updateBtn.classList.add('button-hidden');
        }
        if (deleteBtn) {
            deleteBtn.style.display = 'none';
            deleteBtn.style.visibility = 'hidden';
            deleteBtn.classList.remove('button-visible');
            deleteBtn.classList.add('button-hidden');
        }
        console.log('[DEBUG] Buttons set to ADD mode - Save/Clear visible, Update/Delete hidden');
    } else if (mode === 'edit') {
        // Show Update and Delete buttons, hide Save and Clear
        if (saveBtn) {
            saveBtn.style.display = 'none';
            saveBtn.style.visibility = 'hidden';
            saveBtn.classList.remove('button-visible');
            saveBtn.classList.add('button-hidden');
        }
        if (clearBtn) {
            clearBtn.style.display = 'none';
            clearBtn.style.visibility = 'hidden';
            clearBtn.classList.remove('button-visible');
            clearBtn.classList.add('button-hidden');
        }
        if (updateBtn) {
            updateBtn.style.display = 'inline-block';
            updateBtn.style.visibility = 'visible';
            updateBtn.classList.remove('button-hidden');
            updateBtn.classList.add('button-visible');
        }
        if (deleteBtn) {
            deleteBtn.style.display = 'inline-block';
            deleteBtn.style.visibility = 'visible';
            deleteBtn.classList.remove('button-hidden');
            deleteBtn.classList.add('button-visible');
        }
        console.log('[DEBUG] Buttons set to EDIT mode - Update/Delete visible, Save/Clear hidden');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setDataEntryButtonVisibility('add');
    
    // Add test functions to the global scope for debugging
    window.testButtonVisibility = function() {
        console.log('[DEBUG] Testing button visibility...');
        const saveBtn = document.querySelector('#cbhiForm button[type="submit"]');
        const clearBtn = document.getElementById('clearDataEntryButton');
        const updateBtn = document.getElementById('updatePatientButton');
        const deleteBtn = document.getElementById('deletePatientButton');
        
        console.log('[DEBUG] Button elements found:', {
            saveBtn: saveBtn ? 'found' : 'not found',
            clearBtn: clearBtn ? 'found' : 'not found',
            updateBtn: updateBtn ? 'found' : 'not found',
            deleteBtn: deleteBtn ? 'found' : 'not found'
        });
        
        if (saveBtn) console.log('[DEBUG] Save button display:', saveBtn.style.display, 'visibility:', saveBtn.style.visibility, 'classes:', saveBtn.className);
        if (clearBtn) console.log('[DEBUG] Clear button display:', clearBtn.style.display, 'visibility:', clearBtn.style.visibility, 'classes:', clearBtn.className);
        if (updateBtn) console.log('[DEBUG] Update button display:', updateBtn.style.display, 'visibility:', updateBtn.style.visibility, 'classes:', updateBtn.className);
        if (deleteBtn) console.log('[DEBUG] Delete button display:', deleteBtn.style.display, 'visibility:', deleteBtn.style.visibility, 'classes:', deleteBtn.className);
    };
    
    // Add function to test switching between modes
    window.testSwitchToEdit = function() {
        console.log('[DEBUG] Switching to EDIT mode...');
        setDataEntryButtonVisibility('edit');
        setTimeout(() => testButtonVisibility(), 100);
    };
    
    window.testSwitchToAdd = function() {
        console.log('[DEBUG] Switching to ADD mode...');
        setDataEntryButtonVisibility('add');
        setTimeout(() => testButtonVisibility(), 100);
    };
});

async function setLocationDropdowns(row, woreda, phcu, kebele, zone = null, region = null) {
    const zoneSelect = row.querySelector('.zone-field');
    const woredaSelect = row.querySelector('.woreda-field');
    const healthCenterSelect = row.querySelector('.health-center-field');
    const kebeleSelect = row.querySelector('.kebele-field');
    const regionField = row.querySelector('.region-field');
    
    // Set region - use provided value or default to "Amhara"
    if (regionField) {
        regionField.value = region || 'Amhara';
    }
    
    // Set zone - use provided value or default to "North Shewa"
    if (zoneSelect) {
        // First populate the zone dropdown with all options
        await fetchAndCacheLocations();
        zoneSelect.innerHTML = '<option value="">Select Zone</option>';
        const uniqueZones = [...new Set(locations.map(l => l.zone).filter(Boolean))].sort();
        uniqueZones.forEach(zoneOption => {
            const option = document.createElement('option');
            option.value = zoneOption;
            option.textContent = zoneOption;
            zoneSelect.appendChild(option);
        });
        zoneSelect.value = zone || 'North Shewa';
    }
    
    woredaSelect.value = woreda;
    // Always ensure the PHCU from the record is present as an option
    healthCenterSelect.innerHTML = '';
    if (phcu) {
        const option = document.createElement('option');
        option.value = phcu;
        option.textContent = phcu;
        healthCenterSelect.appendChild(option);
        healthCenterSelect.value = phcu;
    }
    healthCenterSelect.disabled = true; // Always disabled when loading details
    populateKebeleDropdown(phcu, kebeleSelect, woreda);
    kebeleSelect.value = kebele;
}

// --- VALIDATION & CALCULATIONS ---
function validateAge(input) {
    let value = input.value.replace(/[^0-9]/g, '');
    if (parseInt(value) < 0 || value === '') value = '0';
    if (parseInt(value) > 120) value = '120';
    input.value = value;
}

function handlePatientCategoryChange(select) {
    const row = select.closest('tr');
    const cbhiIdInput = row.querySelector('.cbhi-id-field');
    const isCbhiUser = select.value === 'CBHI_User';
    cbhiIdInput.disabled = !isCbhiUser;
    cbhiIdInput.required = isCbhiUser;
    if (!isCbhiUser) cbhiIdInput.value = '';
}

function calculateTotal() {
    const cardConsultation = parseFloat(document.getElementById('cardConsultation').value) || 0;
    const medicines = parseFloat(document.getElementById('medicines').value) || 0;
    const laboratory = parseFloat(document.getElementById('laboratory').value) || 0;
    const imaging = parseFloat(document.getElementById('imaging').value) || 0;
    const medical = parseFloat(document.getElementById('medical').value) || 0;
    const bedFood = parseFloat(document.getElementById('bedFood').value) || 0;
    const other = parseFloat(document.getElementById('other').value) || 0;
    const total = cardConsultation + medicines + laboratory + imaging + medical + bedFood + other;
    document.getElementById('total').value = total.toFixed(2);
}

function setupPaymentEventListeners(rowElement = null) {
    // Add event listeners to all payment input fields
    const paymentFields = ['cardConsultation', 'medicines', 'laboratory', 'imaging', 'medical', 'bedFood', 'other'];
    paymentFields.forEach(fieldId => {
        const field = document.getElementById(fieldId);
        if (field) {
            // Remove existing listeners to avoid duplicates
            field.removeEventListener('input', calculateTotal);
            field.addEventListener('input', calculateTotal);
        }
    });
}

// --- REPORT DISPLAY ---
function displayCbhiUtilizationReport(data) {
    // Helper function to safely access nested properties
    const get = (p, o) => p.reduce((xs, x) => (xs && xs[x]) ? xs[x] : 0, o);
    const format = (num) => (num || 0).toLocaleString();

    // --- 1. Visits by Beneficiaries ---
    const visitsPayingMale = get(['visits', 'paying', 'male'], data);
    const visitsPayingFemale = get(['visits', 'paying', 'female'], data);
    const visitsPayingTotal = visitsPayingMale + visitsPayingFemale;
    const visitsNonpayingMale = get(['visits', 'nonPaying', 'male'], data);
    const visitsNonpayingFemale = get(['visits', 'nonPaying', 'female'], data);
    const visitsNonpayingTotal = visitsNonpayingMale + visitsNonpayingFemale;
    const visitsGrandTotal = visitsPayingTotal + visitsNonpayingTotal;

    document.getElementById('visits_paying_male').textContent = format(visitsPayingMale);
    document.getElementById('visits_paying_female').textContent = format(visitsPayingFemale);
    document.getElementById('visits_paying_total').textContent = format(visitsPayingTotal);
    document.getElementById('visits_nonpaying_male').textContent = format(visitsNonpayingMale);
    document.getElementById('visits_nonpaying_female').textContent = format(visitsNonpayingFemale);
    document.getElementById('visits_nonpaying_total').textContent = format(visitsNonpayingTotal);
    document.getElementById('visits_grand_total').textContent = format(visitsGrandTotal);

    // --- 2. Claims by Department ---
    const departments = ['opd', 'ipd', 'lt5opd', 'emergency', 'mch', 'art'];
    departments.forEach(dept => {
        const payingMale = get(['claims', dept, 'paying', 'male'], data);
        const payingFemale = get(['claims', dept, 'paying', 'female'], data);
        const payingTotal = payingMale + payingFemale;
        const nonpayingMale = get(['claims', dept, 'nonPaying', 'male'], data);
        const nonpayingFemale = get(['claims', dept, 'nonPaying', 'female'], data);
        const nonpayingTotal = nonpayingMale + nonpayingFemale;
        const grandTotal = payingTotal + nonpayingTotal;

        document.getElementById(`claims_${dept}_paying_male`).textContent = format(payingMale);
        document.getElementById(`claims_${dept}_paying_female`).textContent = format(payingFemale);
        document.getElementById(`claims_${dept}_paying_total`).textContent = format(payingTotal);
        document.getElementById(`claims_${dept}_nonpaying_male`).textContent = format(nonpayingMale);
        document.getElementById(`claims_${dept}_nonpaying_female`).textContent = format(nonpayingFemale);
        document.getElementById(`claims_${dept}_nonpaying_total`).textContent = format(nonpayingTotal);
        document.getElementById(`claims_${dept}_grand_total`).textContent = format(grandTotal);
    });

    // --- 3. Amount by Service ---
    const services = ['card', 'meds', 'lab', 'imaging', 'medical', 'bed', 'other'];
    services.forEach(srv => {
        const payingMale = get(['amounts', srv, 'paying', 'male'], data);
        const payingFemale = get(['amounts', srv, 'paying', 'female'], data);
        const payingTotal = payingMale + payingFemale;
        const nonpayingMale = get(['amounts', srv, 'nonPaying', 'male'], data);
        const nonpayingFemale = get(['amounts', srv, 'nonPaying', 'female'], data);
        const nonpayingTotal = nonpayingMale + nonpayingFemale;
        const grandTotal = payingTotal + nonpayingTotal;

        document.getElementById(`amount_${srv}_paying_male`).textContent = format(payingMale);
        document.getElementById(`amount_${srv}_paying_female`).textContent = format(payingFemale);
        document.getElementById(`amount_${srv}_paying_total`).textContent = format(payingTotal);
        document.getElementById(`amount_${srv}_nonpaying_male`).textContent = format(nonpayingMale);
        document.getElementById(`amount_${srv}_nonpaying_female`).textContent = format(nonpayingFemale);
        document.getElementById(`amount_${srv}_nonpaying_total`).textContent = format(nonpayingTotal);
        document.getElementById(`amount_${srv}_grand_total`).textContent = format(grandTotal);
    });

    // --- 4. Referral Numbers ---
    const referrals = ['further', 'stockout', 'notrefer'];
    referrals.forEach(ref => {
        const payingMale = get(['referrals', ref, 'paying', 'male'], data);
        const payingFemale = get(['referrals', ref, 'paying', 'female'], data);
        const payingTotal = payingMale + payingFemale;
        const nonpayingMale = get(['referrals', ref, 'nonPaying', 'male'], data);
        const nonpayingFemale = get(['referrals', ref, 'nonPaying', 'female'], data);
        const nonpayingTotal = nonpayingMale + nonpayingFemale;
        const grandTotal = payingTotal + nonpayingTotal;

        document.getElementById(`referral_${ref}_paying_male`).textContent = format(payingMale);
        document.getElementById(`referral_${ref}_paying_female`).textContent = format(payingFemale);
        document.getElementById(`referral_${ref}_paying_total`).textContent = format(payingTotal);
        document.getElementById(`referral_${ref}_nonpaying_male`).textContent = format(nonpayingMale);
        document.getElementById(`referral_${ref}_nonpaying_female`).textContent = format(nonpayingFemale);
        document.getElementById(`referral_${ref}_nonpaying_total`).textContent = format(nonpayingTotal);
        document.getElementById(`referral_${ref}_grand_total`).textContent = format(grandTotal);
    });

    // --- 5. Totals ---
    // Claim Totals
    const claimsTotalPayingMale = get(['claims', 'totals', 'paying', 'male'], data);
    const claimsTotalPayingFemale = get(['claims', 'totals', 'paying', 'female'], data);
    const claimsTotalPayingTotal = claimsTotalPayingMale + claimsTotalPayingFemale;
    const claimsTotalNonpayingMale = get(['claims', 'totals', 'nonPaying', 'male'], data);
    const claimsTotalNonpayingFemale = get(['claims', 'totals', 'nonPaying', 'female'], data);
    const claimsTotalNonpayingTotal = claimsTotalNonpayingMale + claimsTotalNonpayingFemale;
    const claimsTotalGrandTotal = claimsTotalPayingTotal + claimsTotalNonpayingTotal;

    document.getElementById('claims_total_paying_male').textContent = format(claimsTotalPayingMale);
    document.getElementById('claims_total_paying_female').textContent = format(claimsTotalPayingFemale);
    document.getElementById('claims_total_paying_total').textContent = format(claimsTotalPayingTotal);
    document.getElementById('claims_total_nonpaying_male').textContent = format(claimsTotalNonpayingMale);
    document.getElementById('claims_total_nonpaying_female').textContent = format(claimsTotalNonpayingFemale);
    document.getElementById('claims_total_nonpaying_total').textContent = format(claimsTotalNonpayingTotal);
    document.getElementById('claims_total_grand_total').textContent = format(claimsTotalGrandTotal);

    // Amount Totals
    const amountTotalPayingMale = get(['amounts', 'totals', 'paying', 'male'], data);
    const amountTotalPayingFemale = get(['amounts', 'totals', 'paying', 'female'], data);
    const amountTotalPayingTotal = amountTotalPayingMale + amountTotalPayingFemale;
    const amountTotalNonpayingMale = get(['amounts', 'totals', 'nonPaying', 'male'], data);
    const amountTotalNonpayingFemale = get(['amounts', 'totals', 'nonPaying', 'female'], data);
    const amountTotalNonpayingTotal = amountTotalNonpayingMale + amountTotalNonpayingFemale;
    const amountTotalGrandTotal = amountTotalPayingTotal + amountTotalNonpayingTotal;

    document.getElementById('amount_total_paying_male').textContent = format(amountTotalPayingMale);
    document.getElementById('amount_total_paying_female').textContent = format(amountTotalPayingFemale);
    document.getElementById('amount_total_paying_total').textContent = format(amountTotalPayingTotal);
    document.getElementById('amount_total_nonpaying_male').textContent = format(amountTotalNonpayingMale);
    document.getElementById('amount_total_nonpaying_female').textContent = format(amountTotalNonpayingFemale);
    document.getElementById('amount_total_nonpaying_total').textContent = format(amountTotalNonpayingTotal);
    document.getElementById('amount_total_grand_total').textContent = format(amountTotalGrandTotal);

    // Referral Totals
    const referralTotalPayingMale = get(['referrals', 'totals', 'paying', 'male'], data);
    const referralTotalPayingFemale = get(['referrals', 'totals', 'paying', 'female'], data);
    const referralTotalPayingTotal = referralTotalPayingMale + referralTotalPayingFemale;
    const referralTotalNonpayingMale = get(['referrals', 'totals', 'nonPaying', 'male'], data);
    const referralTotalNonpayingFemale = get(['referrals', 'totals', 'nonPaying', 'female'], data);
    const referralTotalNonpayingTotal = referralTotalNonpayingMale + referralTotalNonpayingFemale;
    const referralTotalGrandTotal = referralTotalPayingTotal + referralTotalNonpayingTotal;

    document.getElementById('referral_total_paying_male').textContent = format(referralTotalPayingMale);
    document.getElementById('referral_total_paying_female').textContent = format(referralTotalPayingFemale);
    document.getElementById('referral_total_paying_total').textContent = format(referralTotalPayingTotal);
    document.getElementById('referral_total_nonpaying_male').textContent = format(referralTotalNonpayingMale);
    document.getElementById('referral_total_nonpaying_female').textContent = format(referralTotalNonpayingFemale);
    document.getElementById('referral_total_nonpaying_total').textContent = format(referralTotalNonpayingTotal);
    document.getElementById('referral_total_grand_total').textContent = format(referralTotalGrandTotal);
    
    document.getElementById('exportCBHIReportButton').disabled = false;

    // Add this after rendering the CBHI Utilization Referral table:
    const cbhiReferralTable = document.getElementById('cbhiUtilizationTable');
    if (cbhiReferralTable) {
        const rows = cbhiReferralTable.querySelectorAll('tbody#cbhiUtilizationBody_referral tr');
        if (rows.length > 0) {
            rows[rows.length - 1].classList.add('sticky-total-row');
        }
    }
}

function displayReport(data, totals) {
    const reportTableBody = document.getElementById('reportTableBody');
    reportTableBody.innerHTML = '';

    if (!data || data.length === 0) {
        reportTableBody.innerHTML = '<tr><td colspan="22">No data available.</td></tr>';
        resetTotals();
        return;
    }

    data.forEach((item, index) => {
        // Normalize ethiopian_date to DD/MM/YYYY format for consistent display
        let ethiopianDate = item.ethiopian_date || gregorianToEthiopian(item.date);
        
        // Ensure DD/MM/YYYY format (handle any variations)
        if (ethiopianDate) {
            ethiopianDate = normalizeEthiopianDateString(ethiopianDate);
        }
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${ethiopianDate || 'N/A'}</td>
            <td>${item.region || 'Amhara'}</td> <!-- Region column, fallback to Amhara -->
            <td>${item.zone || ''}</td> <!-- Added Zone column -->
            <td>${item.woreda}</td><td>${item.health_center}</td><td>${item.kebele}</td>
            <td>${item.mrn}</td><td>${item.name_of_beneficiary}</td><td>${item.age}</td>
            <td>${item.sex}</td><td>${item.patient_category}</td><td>${item.cbhi_id_number || 'N/A'}</td>
            <td>${item.department}</td><td>${item.main_dx}</td><td>${item.referral}</td>
            <td class="amount">${formatCurrency(parseFloat(item.card_consultation) || 0)}</td>
            <td class="amount">${formatCurrency(parseFloat(item.medicines) || 0)}</td>
            <td class="amount">${formatCurrency(parseFloat(item.laboratory) || 0)}</td>
            <td class="amount">${formatCurrency(parseFloat(item.imaging) || 0)}</td>
            <td class="amount">${formatCurrency(parseFloat(item.medical) || 0)}</td>
            <td class="amount">${formatCurrency(parseFloat(item.bed_including_food) || 0)}</td>
            <td class="amount">${formatCurrency(parseFloat(item.other) || 0)}</td>
            <td class="amount total">${formatCurrency(parseFloat(item.total) || 0)}</td>
        `;
        reportTableBody.appendChild(row);
    });
    updateTotals(totals);
}

function updateTotals(totals = {}) {
    document.getElementById('totalCardConsultation').textContent = formatCurrency(totals.cardConsultation || 0);
    document.getElementById('totalMedicines').textContent = formatCurrency(totals.medicines || 0);
    document.getElementById('totalLaboratory').textContent = formatCurrency(totals.laboratory || 0);
    document.getElementById('totalImaging').textContent = formatCurrency(totals.imaging || 0);
    document.getElementById('totalMedical').textContent = formatCurrency(totals.medical || 0);
    document.getElementById('totalBedFood').textContent = formatCurrency(totals.bedFood || 0);
    document.getElementById('totalOther').textContent = formatCurrency(totals.other || 0);
    document.getElementById('totalAmount').textContent = formatCurrency(totals.total || 0);
}
function resetTotals() { updateTotals(); }

// --- DASHBOARD ---
async function updatePatientCategorySummary() {
    try {
        const session = JSON.parse(localStorage.getItem('session') || 'null');
        const requester = session ? session.username : '';
        console.log('[DEBUG] Dashboard summary requester:', requester, session); // Debug log
        const response = await fetch(`/api/reports/patient-category-summary?requester=${encodeURIComponent(requester)}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const summaryData = await response.json();

        const summaryTableBody = document.getElementById('dashboardSummaryBody');
        summaryTableBody.innerHTML = ''; // Clear existing data

        let totalPatients = 0;
        let totalAmount = 0;

        summaryData.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${item.patient_category}</td>
                <td>${item.number_of_patients}</td>
                <td class="amount">${formatCurrency(item.total_amount)}</td>
            `;
            summaryTableBody.appendChild(row);
            totalPatients += parseInt(item.number_of_patients, 10);
            totalAmount += parseFloat(item.total_amount);
        });

        // Add a total row
        const totalRow = document.createElement('tr');
        totalRow.className = 'total-row';
        totalRow.innerHTML = `
            <td><strong>Total</strong></td>
            <td><strong>${totalPatients}</strong></td>
            <td class="amount"><strong>${formatCurrency(totalAmount)}</strong></td>
        `;
        summaryTableBody.appendChild(totalRow);

        // Create the chart
        createPatientCategoryChart(summaryData, totalPatients, totalAmount);

    } catch (error) {
        console.error('Error fetching or displaying summary:', error);
        const summaryTableBody = document.getElementById('dashboardSummaryBody');
        summaryTableBody.innerHTML = `<tr><td colspan="3" class="error-message">Could not load dashboard data.</td></tr>`;
    }
}

// 2. Declare chart instance at the top
let patientCategoryChartInstance;

function createPatientCategoryChart(summaryData, totalPatients, totalAmount) {
    const canvas = document.getElementById('patientCategoryChart');
    const ctx = canvas.getContext('2d');

    // Explicitly destroy any existing chart instance on this canvas
    if (Chart.getChart(canvas)) {
        Chart.getChart(canvas).destroy();
    }

    const labels = summaryData.map(item => item.patient_category);
    const patientPercentages = summaryData.map(item => (item.number_of_patients / totalPatients) * 100);
    const amountPercentages = summaryData.map(item => (item.total_amount / totalAmount) * 100);

    patientCategoryChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Patient Distribution (%)',
                    data: patientPercentages,
                    backgroundColor: 'rgba(54, 162, 235, 0.7)'
                },
                {
                    label: 'Amount Distribution (%)',
                    data: amountPercentages,
                    backgroundColor: 'rgba(255, 99, 132, 0.7)'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' },
                datalabels: {
                    anchor: 'end',
                    align: 'end',
                    color: '#333',
                    font: { weight: 'bold' },
                    formatter: function(value) {
                        // Round the value to a whole number before displaying
                        const numericValue = Number(value);
                        return !isNaN(numericValue) ? numericValue.toFixed(1) + '%' : '';
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: { display: true, text: 'Distribution (%)' },
                    ticks: { callback: value => value + '%' }
                }
            }
        },
        plugins: [ChartDataLabels]
    });
}




async function setupPatientReportFilters() {
    await fetchAndCacheLocations();
    const zoneSelect = document.getElementById('reportZoneSelect');
    const woredaSelect = document.getElementById('reportWoredaSelect');
    const healthCenterSelect = document.getElementById('reportHealthCenterSelect');
    if (!zoneSelect || !woredaSelect || !healthCenterSelect) {
        console.error('Dropdown element(s) missing:', { zoneSelect, woredaSelect, healthCenterSelect });
        return;
    }
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    zoneSelect.innerHTML = '';
    const uniqueZones = [...new Set(locations.map(l => l.zone && l.zone.trim()).filter(Boolean))].sort();
    uniqueZones.forEach(zone => {
        const option = document.createElement('option');
        option.value = zone;
        option.textContent = zone;
        zoneSelect.appendChild(option);
    });

    // Helper to update woreda dropdown based on selected zone(s)
    function updateWoredaDropdown() {
        const selectedZones = Array.from(zoneSelect.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
        const filteredWoredas = unique(locations
            .filter(l => selectedZones.length === 0
                ? (session && session.role === 'REGION' ? l.region === session.region : true)
                : selectedZones.includes(l.zone && l.zone.trim()))
            .map(l => l.woreda && l.woreda.trim())
            .filter(Boolean)
        ).sort();
        woredaSelect.innerHTML = '';
        filteredWoredas.forEach(woreda => {
            const option = document.createElement('option');
            option.value = woreda;
            option.textContent = woreda;
            woredaSelect.appendChild(option);
        });
        healthCenterSelect.innerHTML = '';
    }

    // Helper to update PHCU dropdown based on selected woreda(s)
    function updatePhcuDropdown() {
        const selectedZones = Array.from(zoneSelect.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
        const selectedWoredas = Array.from(woredaSelect.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
        const filteredPhcus = unique(locations
            .filter(l =>
                (selectedZones.length === 0
                    ? (session && session.role === 'REGION' ? l.region === session.region : true)
                    : selectedZones.includes(l.zone && l.zone.trim())) &&
                (selectedWoredas.length === 0 ? true : selectedWoredas.includes(l.woreda && l.woreda.trim()))
            )
            .map(l => l.phcu && l.phcu.trim())
            .filter(Boolean)
        ).sort();
        healthCenterSelect.innerHTML = '';
        filteredPhcus.forEach(phcu => {
            const option = document.createElement('option');
            option.value = phcu;
            option.textContent = phcu;
            healthCenterSelect.appendChild(option);
        });
    }

    // Attach event listeners for dependent dropdowns
    zoneSelect.addEventListener('change', () => {
        updateWoredaDropdown();
    });
    woredaSelect.addEventListener('change', () => {
        updatePhcuDropdown();
    });

    // Initial population based on user role
    if (session && session.role === 'REGION') {
        // Only region is fixed (if present in UI), all other filters are enabled and dependent
        // No pre-selection, let user filter interactively
        updateWoredaDropdown();
        updatePhcuDropdown();
        zoneSelect.disabled = false;
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    } else if (session && session.role === 'ZONE') {
        zoneSelect.value = session.zone || '';
        zoneSelect.disabled = true;
        updateWoredaDropdown();
        const filteredWoredas = unique(locations.filter(l => l.zone === session.zone).map(l => l.woreda && l.woreda.trim()));
        for (let i = 0; i < woredaSelect.options.length; i++) {
            if (filteredWoredas.includes(woredaSelect.options[i].value)) {
                woredaSelect.options[i].selected = true;
            }
        }
        updatePhcuDropdown();
        const filteredPhcus = unique(locations.filter(l => l.zone === session.zone).map(l => l.phcu && l.phcu.trim()));
        for (let i = 0; i < healthCenterSelect.options.length; i++) {
            if (filteredPhcus.includes(healthCenterSelect.options[i].value)) {
                healthCenterSelect.options[i].selected = true;
            }
        }
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    } else if (session && session.role === 'WOREDA') {
        zoneSelect.value = session.zone || '';
        zoneSelect.disabled = true;
        updateWoredaDropdown();
        woredaSelect.innerHTML = '';
        const woredaOption = document.createElement('option');
        woredaOption.value = session.woreda;
        woredaOption.textContent = session.woreda;
        woredaOption.selected = true;
        woredaSelect.appendChild(woredaOption);
        woredaSelect.disabled = true;
        updatePhcuDropdown();
        const filteredPhcus = unique(locations.filter(l => l.woreda === session.woreda).map(l => l.phcu && l.phcu.trim()));
        for (let i = 0; i < healthCenterSelect.options.length; i++) {
            if (filteredPhcus.includes(healthCenterSelect.options[i].value)) {
                healthCenterSelect.options[i].selected = true;
            }
        }
        healthCenterSelect.disabled = false;
    } else if (session && session.role === 'PHCU') {
        zoneSelect.value = session.zone || '';
        zoneSelect.disabled = true;
        woredaSelect.innerHTML = '';
        const woredaOption = document.createElement('option');
        woredaOption.value = session.woreda;
        woredaOption.textContent = session.woreda;
        woredaOption.selected = true;
        woredaSelect.appendChild(woredaOption);
        woredaSelect.disabled = true;
        healthCenterSelect.innerHTML = '';
        const phcuOption = document.createElement('option');
        phcuOption.value = session.phcu;
        phcuOption.textContent = session.phcu;
        phcuOption.selected = true;
        healthCenterSelect.appendChild(phcuOption);
        healthCenterSelect.disabled = true;
    } else {
        // Default logic for other roles
        zoneSelect.disabled = false;
        woredaSelect.disabled = false;
        healthCenterSelect.disabled = false;
    }
}

// --- DATE & FORMATTING UTILS ---
function gregorianToEthiopian(gregorianDateString) {
    // Expects input as 'YYYY-MM-DD' (Gregorian)
    if (!gregorianDateString) return 'N/A';
    const [year, month, day] = gregorianDateString.split('-').map(Number);
    if (!year || !month || !day) return gregorianDateString;
    const etDate = EthiopianCalendar.gregorianToEthiopian(year, month, day);
    return EthiopianCalendar.formatEthiopianDate(etDate.year, etDate.month, etDate.day);
}
function ethiopianToGregorian(ethiopianDateString) {
    // Expects input as 'DD/MM/YYYY' (Ethiopian)
    if (!ethiopianDateString) return '';
    ethiopianDateString = normalizeEthiopianDateString(ethiopianDateString);
    
    try {
        const [day, month, year] = ethiopianDateString.split('/').map(Number);
        if (!year || !month || !day) {
            console.warn('Invalid Ethiopian date format:', ethiopianDateString);
            return '';
        }
        
        const grDate = EthiopianCalendar.ethiopianToGregorian(year, month, day);
        // Return as 'YYYY-MM-DD' for HTML5 date input and backend
        const result = `${grDate.year.toString().padStart(4, '0')}-${grDate.month.toString().padStart(2, '0')}-${grDate.day.toString().padStart(2, '0')}`;
        console.log('Date conversion:', ethiopianDateString, '->', result);
        return result;
    } catch (error) {
        console.error('Error converting Ethiopian date:', ethiopianDateString, error);
        return '';
    }
}

// Normalize EC string into DD/MM/YYYY
function normalizeEthiopianDateString(value) {
    if (!value || typeof value !== 'string') return value || '';
    const trimmed = value.trim();
    // Already DD/MM/YYYY
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
    // D/M/YYYY, DD/M/YYYY, D/MM/YYYY
    const m = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
        const d = m[1].toString().padStart(2, '0');
        const mo = m[2].toString().padStart(2, '0');
        const y = m[3];
        return `${d}/${mo}/${y}`;
    }
    // If user typed with dashes: DD-MM-YYYY or D-M-YYYY
    const m2 = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (m2) {
        const d = m2[1].toString().padStart(2, '0');
        const mo = m2[2].toString().padStart(2, '0');
        const y = m2[3];
        return `${d}/${mo}/${y}`;
    }
    // Handle YYYY-MM-DD format (Gregorian) - convert to DD/MM/YYYY
    const m3 = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m3) {
        const y = m3[1];
        const mo = m3[2].toString().padStart(2, '0');
        const d = m3[3].toString().padStart(2, '0');
        return `${d}/${mo}/${y}`;
    }
    return trimmed;
}

// Helper function to validate date range
function validateDateRange(startDate, endDate) {
    if (!startDate || !endDate) return false;
    
    const startGregorian = ethiopianToGregorian(startDate);
    const endGregorian = ethiopianToGregorian(endDate);
    
    if (!startGregorian || !endGregorian) return false;
    
    return startGregorian <= endGregorian;
}
function initializeEthiopianDatePickers(container) {
    container.querySelectorAll('.ethiopian-date-picker:not(.ethiopian-date-picker-initialized)').forEach(input => {
        new EthiopianDatePicker(input, { dateFormat: 'dd/mm/yyyy' });
        input.classList.add('ethiopian-date-picker-initialized');
        // Set today's Ethiopian date as default
        const today = new Date();
        const gYear = today.getFullYear();
        const gMonth = today.getMonth() + 1;
        const gDay = today.getDate();
        const etDate = EthiopianCalendar.gregorianToEthiopian(gYear, gMonth, gDay);
        input.value = EthiopianCalendar.formatEthiopianDate(etDate.year, etDate.month, etDate.day);

        // Normalize to DD/MM/YYYY on blur/change
        const normalizeHandler = () => {
            input.value = normalizeEthiopianDateString(input.value);
        };
        input.addEventListener('blur', normalizeHandler);
        input.addEventListener('change', normalizeHandler);
    });

    // Hook preview updates
    const s = document.getElementById('reportStartDate');
    const e = document.getElementById('reportEndDate');
    if (s && e) {
        const updatePreview = () => {
            const modeEl = document.getElementById('reportDateMode');
            const previewEl = document.getElementById('reportDatePreview');
            if (!modeEl || !previewEl) return;
            const mode = modeEl.value || 'EC';
            const ecStart = normalizeEthiopianDateString(s.value);
            const ecEnd = normalizeEthiopianDateString(e.value);
            if (mode === 'EC') {
                const gStart = ethiopianToGregorian(ecStart);
                const gEnd = ethiopianToGregorian(ecEnd);
                previewEl.textContent = gStart && gEnd ? `Converted to GC: ${gStart} → ${gEnd}` : '';
            } else {
                // If user chooses GC mode, show converted to EC
                const gStart = s.value;
                const gEnd = e.value;
                const ecS = gregorianToEthiopianDateString(gStart);
                const ecE = gregorianToEthiopianDateString(gEnd);
                previewEl.textContent = ecS && ecE ? `Converted to EC: ${ecS} → ${ecE}` : '';
            }
        };
        ['change','input','blur'].forEach(evt => {
            s.addEventListener(evt, updatePreview);
            e.addEventListener(evt, updatePreview);
        });
        const modeEl = document.getElementById('reportDateMode');
        if (modeEl) modeEl.addEventListener('change', updatePreview);
        setTimeout(updatePreview, 0);
    }
}
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-ET', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount || 0);
}
function getSelectedOptions(selectElement) {
    return Array.from(selectElement.selectedOptions).map(opt => opt.value && opt.value.trim()).filter(Boolean);
}

// --- UI HELPERS ---
function showToast(message, type = 'info') {
    let toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toastContainer';
        document.body.appendChild(toastContainer);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}
function showLoading() { document.getElementById('reportLoadingOverlay').style.display = 'flex'; }
function hideLoading() { document.getElementById('reportLoadingOverlay').style.display = 'none'; }
function showCbhiLoading() { document.getElementById('cbhiLoadingOverlay').style.display = 'flex'; }
function hideCbhiLoading() { document.getElementById('cbhiLoadingOverlay').style.display = 'none'; }


// --- EXPORT ---
function exportToExcel() {
    const table = document.getElementById('reportTable');
    if (!table) return showToast('No data to export', 'error');
    try {
        const wb = XLSX.utils.table_to_book(table, { raw: true });
        XLSX.writeFile(wb, `Patient_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (e) { showToast('Error exporting report.', 'error'); }
}
function exportCBHIReport() {
    const table = document.getElementById('cbhiUtilizationTable');
    if (!table) return showToast('No data to export', 'error');
    try {
        const wb = XLSX.utils.table_to_book(table);
        XLSX.writeFile(wb, `CBHI_Utilization_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (e) { showToast('Error exporting report.', 'error'); }
}
// --- BACKUP & RESTORE ---
async function backupNow() {
    if (!confirm('This will create a new manual backup file. This is the only way to back up your data. Do you want to continue?')) return;
    try {
        const response = await fetch('/api/backup', { method: 'POST' });
        const data = await response.json();
        if (data.success) {
            alert(data.message);
        } else {
            alert('Failed to create backup.' + (data.error ? '\n' + data.error : ''));
        }
    } catch (e) { alert('Backup failed. ' + (e.message || '')); }
}
// ADD THIS FUNCTION:
function validateMRN(input) {
    const mrn = input.value.trim();
    const warning = input.parentNode.querySelector('#mrnWarning');
    // Only allow digits
    input.value = mrn.replace(/[^0-9]/g, '');
    // Check length
    if (input.value.length > 6) input.value = input.value.slice(0, 6);
    if (input.value.length < 5 || input.value.length > 6) {
        if (warning) {
            warning.style.display = 'inline';
            warning.textContent = 'MRN must be 5 or 6 digits';
        }
    } else {
        if (warning) {
            warning.style.display = 'none';
            warning.textContent = '';
        }
    }
}

window.showAddUserDialog = showAddUserDialog;

// Force logout on app/browser close
window.addEventListener('beforeunload', () => {
    localStorage.removeItem('session');
    localStorage.removeItem('isLoggedIn');
});

// --- USER MANAGEMENT (SuperAdmin only) ---
async function populateUserList() {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'ALL') return;
    try {
        const response = await authFetch(`/api/users?requester=${session.username}`);
        if (!response.ok) throw new Error('Failed to fetch users.');
        const users = await response.json();
        // Group users by role using the helper
        const grouped = groupUsersByRole(users);
        // Sort each group alphabetically by username
        Object.keys(grouped).forEach(role => {
            grouped[role].sort((a, b) => a.username.localeCompare(b.username));
        });
        // Render users into the correct collapsible containers
        const roleToGroupId = { REGION: 'regionGroup', ZONE: 'zoneGroup', WOREDA: 'woredaGroup', PHCU: 'phcuGroup' };
        Object.entries(roleToGroupId).forEach(([role, groupId]) => {
            const container = document.querySelector(`#${groupId} .user-list`);
            if (container) {
                container.innerHTML = grouped[role].map(u => `
                    <div class="user-row">
                        <span>${u.username}</span>
                        <span>(${u.role})</span>
                        <span>${u.region || ''}</span>
                        <span>${u.zone || ''}</span>
                        <span>${u.woreda || ''}</span>
                        <span>${u.phcu || ''}</span>
                        <div class="user-actions">
                            <button onclick="viewUserDetails('${u.id}')">View Details</button>
                            <button onclick="showEditUserDialog('${u.id}')">Edit</button>
                            <button onclick="showChangePasswordDialog('${u.id}', '${u.username}')">Change Password</button>
                            <button onclick="deleteUser('${u.id}')">Delete</button>
                        </div>
                    </div>
                `).join('') || '<div class="user-row">No users</div>';
            }
        });
        // Start all sections collapsed
        document.querySelectorAll('.collapse-content').forEach(div => div.classList.add('collapsed'));
        // Set up collapsible event listeners
        document.querySelectorAll('.user-group-header.collapsible').forEach(header => {
            header.onclick = function() {
                this.classList.toggle('active');
                const content = this.nextElementSibling;
                if (content) {
                    content.classList.toggle('collapsed');
                }
            };
        });
        // After populateUserList definition, add a helper to re-attach listeners
        reattachCollapsibleListeners();
    } catch (error) {
        alert('Error fetching users: ' + error.message);
    }
}

// Replace old showAddUserDialog with a stub
function showAddUserDialog() { /* replaced by modal logic */ }

async function addUser(username, password, role, region, zone, woreda, phcu) {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    alert('[DEBUG] addUser called. Session: ' + JSON.stringify(session));
    if (!session || session.role !== 'ALL') {
        alert('[DEBUG] Not SuperAdmin. Cannot add user.');
        return;
    }
    try {
        const response = await fetch('/api/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, role, region, zone, woreda, phcu, requester: session.username })
        });
        const result = await response.json();
        alert(`[DEBUG] Server response: ${JSON.stringify(result)}`);
        if (!response.ok || !result.success) {
            throw new Error(result.error || 'Failed to add user.');
        }
        alert('User added successfully!');
        populateUserList();
    } catch (error) {
        alert('[DEBUG] Error: ' + error.message);
    }
}

function showChangePasswordDialog(userId, username) {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'ALL') return;
    const newPassword = prompt(`Enter new password for user ${username}:`);
    if (!newPassword) return;
    changePassword(userId, newPassword);
}

async function changePassword(userId, newPassword) {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'ALL') return;
    try {
        const response = await fetch('/api/users/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, newPassword, requester: session.username })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Failed to change password.');
        alert('Password changed successfully!');
    } catch (error) {
        alert(error.message);
    }
}

function viewUserDetails(userId) {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'ALL') return;
    authFetch(`/api/users?requester=${session.username}`)
        .then(res => res.json())
        .then(users => {
            if (!Array.isArray(users)) {
                alert('Invalid user data');
                return;
            }
            const user = users.find(u => u.id == userId);
            if (!user) return alert('User not found.');
            alert(
                `Username: ${user.username}\n` +
                `Role: ${user.role}\n` +
                `Region: ${user.region || ''}\n` +
                `Zone: ${user.zone || ''}\n` +
                `Woreda: ${user.woreda || ''}\n` +
                `PHCU: ${user.phcu || ''}`
            );
        })
        .catch(() => alert('Failed to load user details.'));
}

function showEditUserDialog(userId) {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'ALL') return;
    authFetch(`/api/users?requester=${session.username}`)
        .then(res => res.json())
        .then(users => {
            if (!Array.isArray(users)) {
                alert('Invalid user data');
                return;
            }
            const user = users.find(u => u.id == userId);
            if (!user) return alert('User not found.');
            const newRole = prompt('Edit role:', user.role);
            const newRegion = prompt('Edit region:', user.region || '');
            const newZone = prompt('Edit zone:', user.zone || '');
            const newWoreda = prompt('Edit woreda:', user.woreda || '');
            const newPhcu = prompt('Edit PHCU:', user.phcu || '');
            if (
                newRole !== null &&
                (newRole !== user.role || newRegion !== user.region || newZone !== user.zone || newWoreda !== user.woreda || newPhcu !== user.phcu)
            ) {
                updateUser(userId, { role: newRole, region: newRegion, zone: newZone, woreda: newWoreda, phcu: newPhcu });
            }
        });
}

async function updateUser(userId, updates) {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session || session.role !== 'ALL') return;
    try {
        const response = await fetch(`/api/users/${userId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...updates, requester: session.username })
        });
        if (!response.ok) throw new Error('Failed to update user');
        alert('User updated!');
        populateUserList();
    } catch (e) {
        alert('Update failed.');
    }
}

// --- KEBELE DROPDOWN FIX ---
function populateKebeleDropdown(selectedHealthCenter, kebeleSelect, selectedWoreda) {
    selectedWoreda = selectedWoreda || '';
    kebeleSelect.innerHTML = '<option value="">SELECT KEBELE</option>';
    // Only show kebeles for the selected woreda and PHCU
    let kebeles = [];
    if (selectedWoreda && selectedHealthCenter) {
        kebeles = [...new Set(locations
            .filter(loc => selectedWoreda && normalizeWoreda(loc.woreda) === normalizeWoreda(selectedWoreda) && loc.phcu === selectedHealthCenter && loc.kebele)
            .map(loc => loc.kebele.trim())
        )].sort();
    } else if (selectedWoreda) {
        kebeles = [...new Set(locations
            .filter(loc => selectedWoreda && normalizeWoreda(loc.woreda) === normalizeWoreda(selectedWoreda) && loc.kebele)
            .map(loc => loc.kebele.trim())
        )].sort();
    } else {
        kebeles = [...new Set(locations.map(loc => (loc.kebele ? loc.kebele.trim() : null)).filter(Boolean))].sort();
    }
    if (kebeles.length === 0) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'No kebeles found for selection';
        kebeleSelect.appendChild(option);
    } else {
        kebeles.forEach(kebele => {
            const option = document.createElement('option');
            option.value = kebele;
            option.textContent = kebele.replace(/Health post/i, 'KEBELE').toUpperCase();
            kebeleSelect.appendChild(option);
        });
    }
}

function initializeDataEntry() {
    addRow();
    const searchBtn = document.getElementById('searchPatientButton');
    if (searchBtn && !searchBtn.hasListener) {
        searchBtn.addEventListener('click', searchPatientByMRN);
        searchBtn.hasListener = true;
    }
    const updateBtn = document.getElementById('updatePatientButton');
    if (updateBtn && !updateBtn.hasListener) {
       updateBtn.addEventListener('click', updatePatient);
       updateBtn.hasListener = true;
    }
    const deleteBtn = document.getElementById('deletePatientButton');
    if (deleteBtn && !deleteBtn.hasListener) {
       deleteBtn.addEventListener('click', deletePatient);
       deleteBtn.hasListener = true;
    }
}

function initializeReportSection() {
    setupPatientReportFilters();
    
    // Add event listeners for regular report date validation
    const reportStartDate = document.getElementById('reportStartDate');
    const reportEndDate = document.getElementById('reportEndDate');
    if (reportStartDate && reportEndDate) {
        const validateDateRange = () => {
            const startDate = reportStartDate.value;
            const endDate = reportEndDate.value;
            if (startDate && endDate) {
                const startGregorian = ethiopianToGregorian(startDate);
                const endGregorian = ethiopianToGregorian(endDate);
                
                // Validate and auto-correct invalid date ranges
                if (startGregorian && endGregorian && startGregorian > endGregorian) {
                    console.log('Invalid date range detected in regular report, auto-correcting...');
                    // Swap the dates
                    reportStartDate.value = endDate;
                    reportEndDate.value = startDate;
                    showToast('Date range auto-corrected: start date was after end date', 'warning');
                }
            }
        };
        
        reportStartDate.addEventListener('change', validateDateRange);
        reportEndDate.addEventListener('change', validateDateRange);
    }
}
function initializeCBHIReport() {
    setupCBHILocationFilters();
    setDefaultCBHIDates();
    const genBtn = document.getElementById('generateCBHIReportButton');
    if (genBtn) genBtn.onclick = generateCBHIReport;
    const expBtn = document.getElementById('exportCBHIReportButton');
    if (expBtn) expBtn.onclick = exportCBHIReport;
}
function initializeSettings() {
    populateUserList();
    populateSettingsDropdowns();
    const backupBtn = document.getElementById('backupNowBtn');
    if (backupBtn) backupBtn.onclick = backupNow;
    const restoreBtn = document.getElementById('restoreBtn');
    if (restoreBtn) restoreBtn.onclick = restoreNow;
    // JSON Import/Export buttons
    const importBtn = document.getElementById('importDataBtn');
    const exportBtn = document.getElementById('exportDataBtn');
    const importInput = document.getElementById('importDataFileInput');
    if (importBtn && importInput) {
        importBtn.onclick = () => importInput.click();
        importInput.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const text = await file.text();
                const jsonData = JSON.parse(text);
                await importDataFromJSON(jsonData);
                showToast('JSON Import successful!', 'success');
            } catch (err) {
                showToast('JSON Import failed: ' + err.message, 'error');
            }
        };
    }
    if (exportBtn) {
        exportBtn.onclick = async () => {
            try {
                await exportDataAsJSON();
                showToast('JSON Export successful!', 'success');
            } catch (err) {
                showToast('JSON Export failed: ' + err.message, 'error');
            }
        };
    }
}

// Export all relevant data as JSON and trigger download
async function exportDataAsJSON() {
    // Example: gather all patient and user data (customize as needed)
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    let patients = [];
    let users = [];
    try {
        // Fetch all patients (customize endpoint as needed)
        const patientRes = await authFetch('/api/patient_data/all');
        if (patientRes.ok) patients = await patientRes.json();
        // Fetch all users (if allowed)
        if (session && (session.role === 'ALL' || session.username === 'AbeTech')) {
            const userRes = await authFetch('/api/users');
            if (userRes.ok) users = await userRes.json();
        }
    } catch (e) {
        // Ignore fetch errors, export what we have
    }
    const exportObj = { patients, users };
    const jsonStr = JSON.stringify(exportObj, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exported_data_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

// Import JSON data and merge into system
async function importDataFromJSON(jsonData) {
    // Example: import patients and users (customize as needed)
    if (jsonData.patients && Array.isArray(jsonData.patients)) {
        for (const patient of jsonData.patients) {
            try {
                await fetch('/api/patient_data', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(patient)
                });
            } catch (e) {
                // Optionally log or show error for each patient
            }
        }
    }
    if (jsonData.users && Array.isArray(jsonData.users)) {
        for (const user of jsonData.users) {
            try {
                await fetch('/api/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(user)
                });
            } catch (e) {
                // Optionally log or show error for each user
            }
        }
    }
}

function setDefaultCBHIDates() {
    // Set a date range: start date = 1 month ago, end date = today
    const today = EthiopianCalendar.getCurrentEthiopianDate();
    
    // Calculate 1 month ago
    let startYear = today.year;
    let startMonth = today.month - 1;
    let startDay = today.day;
    
    if (startMonth <= 0) {
        startMonth = 12;
        startYear--;
    }
    
    const startDate = EthiopianCalendar.formatEthiopianDate(startYear, startMonth, startDay);
    const endDate = EthiopianCalendar.formatEthiopianDate(today.year, today.month, today.day);
    
    const startDateInput = document.getElementById('cbhiStartDate');
    const endDateInput = document.getElementById('cbhiEndDate');
    
    if (startDateInput) startDateInput.value = startDate;
    if (endDateInput) endDateInput.value = endDate;
    
    console.log('CBHI Date range set:', { startDate, endDate });
}

async function populateSettingsDropdowns() {
    await fetchAndCacheLocations();
    // Removed region/zone/woreda/phcu dropdown logic as these elements are not present or needed
}

// After populateUserList definition, add a helper to re-attach listeners
function reattachCollapsibleListeners() {
    document.querySelectorAll('.user-group-header.collapsible').forEach(header => {
        // Remove previous listeners by cloning
        const newHeader = header.cloneNode(true);
        header.parentNode.replaceChild(newHeader, header);
        newHeader.addEventListener('click', function() {
            console.log('Header clicked:', this.textContent); // Debug log
            this.classList.toggle('active');
            const content = this.nextElementSibling;
            if (content) {
                content.classList.toggle('collapsed');
                console.log('Toggled collapsed for:', content); // Debug log
            } else {
                console.warn('No nextElementSibling for header:', this.textContent); // Debug log
            }
        });
    });
}

if (typeof EthiopianDatePicker === 'undefined') {
    alert('EthiopianDatePicker is NOT loaded! Check your script order in index.html.');
}

// After successful login, show username under logout button
function showLoggedInUser() {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    const userDiv = document.getElementById('loggedInUser');
    if (userDiv && session && session.username) {
        userDiv.textContent = `Logged in as: ${session.username}`;
        userDiv.style.display = 'block';
    }
}
// Call this after login and on page load if logged in

// --- Display selected Woreda and PHCU ---
function updateSelectedLocationDisplay() {
    const woredaSelect = document.getElementById('woredaSelect');
    const phcuSelect = document.getElementById('healthCenterSelect');
    const woredaDisplay = document.getElementById('selectedWoredaDisplay');
    const phcuDisplay = document.getElementById('selectedPhcuDisplay');
    if (woredaSelect && woredaDisplay) {
        // Removed selection notification display
        woredaDisplay.textContent = '';
    }
    if (phcuSelect && phcuDisplay) {
        // Removed selection notification display
        phcuDisplay.textContent = '';
    }
}

// --- Display selected Woreda and PHCU for reports ---
function updateReportSelectedLocationDisplay() {
    const woredaSelect = document.getElementById('reportWoredaSelect');
    const phcuSelect = document.getElementById('reportHealthCenterSelect');
    const woredaDisplay = document.getElementById('reportSelectedWoredaDisplay');
    const phcuDisplay = document.getElementById('reportSelectedPhcuDisplay');
    if (woredaSelect && woredaDisplay) {
        // Removed selection notification display
        woredaDisplay.textContent = '';
    }
    if (phcuSelect && phcuDisplay) {
        // Removed selection notification display
        phcuDisplay.textContent = '';
    }
}

// --- Display selected Zone, Woreda and PHCU for CBHI reports ---
function updateCBHISelectedLocationDisplay() {
    const zoneSelect = document.getElementById('cbhiZoneSelect');
    const woredaSelect = document.getElementById('cbhiWoredaSelect');
    const phcuSelect = document.getElementById('cbhiHealthCenterSelect');
    const zoneDisplay = document.getElementById('cbhiSelectedZoneDisplay');
    const woredaDisplay = document.getElementById('cbhiSelectedWoredaDisplay');
    const phcuDisplay = document.getElementById('cbhiSelectedPhcuDisplay');
    
    if (zoneSelect && zoneDisplay) {
        // Removed selection notification display
        zoneDisplay.textContent = '';
    }
    if (woredaSelect && woredaDisplay) {
        // Removed selection notification display
        woredaDisplay.textContent = '';
    }
    if (phcuSelect && phcuDisplay) {
        // Removed selection notification display
        phcuDisplay.textContent = '';
    }
}

// Ensure normalizeWoreda is defined at the top for global use
function normalizeWoreda(woreda) {
    return (woreda || '').trim().toUpperCase();
}

function normalizePhcuName(name) {
    if (!name || typeof name !== 'string') return '';
    return name
        .toUpperCase()
        .replace(/HOSPITAL|PRIMARY|GENERAL|COMPREHENSIVE|UNIVERSITY|HEALTH\s*CENTER|HEALTHCENTER|PHCU|H\/C/g, '')
        .replace(/\s+/g, '')
        .trim();
}

// Helper function to update woreda dropdown based on selected zone
function updateWoredaDropdownForZone(selectedZone, woredaSelect, healthCenterSelect, kebeleSelect) {
    if (!selectedZone) {
        // If no zone selected, show all woredas
        const allWoredas = unique(locations.map(loc => loc.woreda ? normalizeWoreda(loc.woreda) : '').filter(Boolean));
        woredaSelect.innerHTML = '<option value="">SELECT WOREDA</option>';
        allWoredas.sort().forEach(woreda => {
            const option = document.createElement('option');
            option.value = woreda;
            option.textContent = woreda;
            woredaSelect.appendChild(option);
        });
        return;
    }
    
    const filteredWoredas = unique(locations
        .filter(loc => loc.zone === selectedZone)
        .map(loc => loc.woreda ? normalizeWoreda(loc.woreda) : '')
        .filter(Boolean)
    );
    
    woredaSelect.innerHTML = '<option value="">SELECT WOREDA</option>';
    filteredWoredas.sort().forEach(woreda => {
        const option = document.createElement('option');
        option.value = woreda;
        option.textContent = woreda;
        woredaSelect.appendChild(option);
    });
    
    // Clear PHCU and kebele dropdowns
    healthCenterSelect.innerHTML = '<option value="">SELECT PHCU</option>';
    if (kebeleSelect) kebeleSelect.innerHTML = '<option value="">SELECT KEBELE</option>';
}

// Helper function to update PHCU dropdown based on selected woreda
function updatePhcuDropdownForWoreda(selectedWoreda, healthCenterSelect, kebeleSelect, selectedZone = null) {
    if (!selectedWoreda) {
        // If no woreda selected, show all PHCUs
        const allPhcus = unique(locations.map(loc => loc.phcu).filter(Boolean));
        healthCenterSelect.innerHTML = '<option value="">SELECT PHCU</option>';
        allPhcus.sort().forEach(phcu => {
            const option = document.createElement('option');
            option.value = phcu;
            option.textContent = phcu;
            healthCenterSelect.appendChild(option);
        });
        return;
    }
    
    let filteredPhcus = locations.filter(loc => 
        loc.woreda && normalizeWoreda(loc.woreda) === normalizeWoreda(selectedWoreda)
    );
    
    // If zone is also selected, filter by zone as well
    if (selectedZone) {
        filteredPhcus = filteredPhcus.filter(loc => loc.zone === selectedZone);
    }
    
    const phcuList = unique(filteredPhcus.map(loc => loc.phcu).filter(Boolean));
    
    healthCenterSelect.innerHTML = '<option value="">SELECT PHCU</option>';
    phcuList.sort().forEach(phcu => {
        const option = document.createElement('option');
        option.value = phcu;
        option.textContent = phcu;
        healthCenterSelect.appendChild(option);
    });
    
    // Clear kebele dropdown
    if (kebeleSelect) kebeleSelect.innerHTML = '<option value="">SELECT KEBELE</option>';
}

// Placeholder for populateHealthCenterDropdown to prevent ReferenceError
function populateHealthCenterDropdown(woreda, healthCenterSelect, kebeleSelect, sourceLocations = locations) {
    if (!healthCenterSelect) return;
    healthCenterSelect.innerHTML = '';
    const normalizedWoreda = normalizeWoreda(woreda);

    // Filter locations for the selected woreda, handle nulls and trim/case
    const phcus = Array.from(new Set(
        sourceLocations
            .filter(loc => loc.woreda && normalizeWoreda(loc.woreda) === normalizedWoreda && loc.phcu)
            .map(loc => (typeof loc.phcu === 'string' ? loc.phcu.trim() : ''))
            .filter(Boolean)
    ));

    // Add a default option
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'SELECT PHCU';
    healthCenterSelect.appendChild(defaultOption);

    // Add PHCU options
    phcus.forEach(phcu => {
        const option = document.createElement('option');
        option.value = phcu;
        option.textContent = phcu;
        healthCenterSelect.appendChild(option);
    });

    // Optionally, clear kebele dropdown if provided
    if (kebeleSelect) {
        kebeleSelect.innerHTML = '';
        const kebeleOption = document.createElement('option');
        kebeleOption.value = '';
        kebeleOption.textContent = 'Enter Kebele';
        kebeleSelect.appendChild(kebeleOption);
    }
}

// Group users by their role for user management UI
function groupUsersByRole(users) {
    // Returns an object: { REGION: [...], ZONE: [...], WOREDA: [...], PHCU: [...] }
    return users.reduce((groups, user) => {
        if (!groups[user.role]) groups[user.role] = [];
        groups[user.role].push(user);
        return groups;
    }, {});
}

async function deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user?')) return;
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    try {
        const response = await fetch(`/api/users/${userId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requester: session.username })
        });
        const result = await response.json();
        if (response.ok && result.success) {
            showToast('User deleted successfully!', 'success');
            populateUserList(); // Refresh the user list
        } else {
            showToast(result.error || 'Failed to delete user', 'error');
        }
    } catch (err) {
        showToast('Failed to delete user', 'error');
    }
}

// --- Budget Section ---
function initializeBudget() {
    const yearInput = document.getElementById('budgetYear');
    if (yearInput && !yearInput.value) {
        const y = new Date().getFullYear();
        yearInput.value = y;
    }
 
    const loadBtn = document.getElementById('budgetLoadBtn');
    if (loadBtn && !loadBtn.hasListener) {
        loadBtn.addEventListener('click', async () => {
            const year = parseInt(document.getElementById('budgetYear').value, 10);
            if (!year) return;
            try {
                const res = await fetch(`/api/budget?year=${year}`);
                if (!res.ok) throw new Error('Failed to load budget data');
                const data = await res.json();
                showToast('Budget loaded successfully', 'success');
                // TODO: Implement new budget concept loading logic here
            } catch (error) {
                showToast('Failed to load budget: ' + error.message, 'error');
            }
        });
        loadBtn.hasListener = true;
    }

    const saveBtn = document.getElementById('budgetSaveBtn');
    if (saveBtn && !saveBtn.hasListener) {
        saveBtn.addEventListener('click', async () => {
            const year = parseInt(document.getElementById('budgetYear').value, 10);
            if (!year) return showToast('Enter a valid year', 'error');
            try {
                // TODO: Implement new budget concept saving logic here
                const budgetData = {
                    year: year,
                    // Add your new budget structure here
                };
                const res = await fetch('/api/budget/save', { 
                    method:'POST', 
                    headers:{'Content-Type':'application/json'}, 
                    body: JSON.stringify(budgetData) 
                });
                if (!res.ok) throw new Error((await res.json()).error||'Failed to save');
                showToast('Budget saved successfully', 'success');
            } catch (e) {
                showToast('Save failed: ' + e.message, 'error');
            }
        });
        saveBtn.hasListener = true;
    }
}

// --- HCF Section ---
function initializeHCF() {
    const hcfDataEntryBtn = document.getElementById('hcfDataEntryBtn');
    const hcfReportBtn = document.getElementById('hcfReportBtn');
    const hcfInternalRevenueBtn = document.getElementById('hcfInternalRevenueBtn');
    const hcfContent = document.getElementById('hcfContent');

    if (hcfDataEntryBtn) {
        hcfDataEntryBtn.addEventListener('click', () => {
            // Show HCF Data Entry interface with Budget, Reimbursed, and Revenue Expenditure buttons
            hcfContent.innerHTML = `
                <div class="hcf-data-entry-section">
                    <h3>HCF Data Entry</h3>
                    <div class="hcf-actions" style="margin-bottom: 1rem; display: flex; gap: .75rem;">
                        <button id="hcfBudgetBtn" class="btn btn-warning" onclick="showSection('budget')">Budget</button>
                        <button id="hcfReimbursedBtn" class="btn btn-info" onclick="showHCFReimbursed()">Exempted & Credit Services</button>
                        <button id="hcfRevenueExpenditureBtn" class="btn btn-success" onclick="showHCFRevenueExpenditure()">Exempted & Credit Service</button>
                    </div>
                    <div class="hcf-data-entry-content">
                        <p>HCF Data Entry functionality will be implemented here.</p>
                    </div>
                </div>
            `;
        });
    }

    if (hcfReportBtn) {
        hcfReportBtn.addEventListener('click', () => {
            console.log('HCF Report button clicked');
            // Show HCF Report interface with Internal Revenue button
            hcfContent.innerHTML = `
                <div class="hcf-report-section">
                    <h3>HCF Report</h3>
                    <div class="hcf-report-actions" style="margin-bottom: 1rem; display: flex; gap: .75rem;">
                        <button id="hcfInternalRevenueBtn" class="btn btn-info" onclick="showHCFInternalRevenue()">Internal Revenue</button>
                        <button id="hcfExemptedServiceBtn" class="btn btn-warning" onclick="showHCFExemptedService()">Exempted Service</button>
                        <button id="hcfCreditServiceBtn" class="btn btn-danger" onclick="showHCFCreditService()">Credit Service</button>
                    </div>
                    <div class="hcf-report-content">
                        <p>HCF Report functionality will be implemented here.</p>
                    </div>
                </div>
            `;
        });
    }


}

// --- HCF Budget Section ---
function showHCFBudget() {
    const hcfContent = document.getElementById('hcfContent');
    hcfContent.innerHTML = `
        <div class="hcf-budget-section">
            <h3>HCF Budget Data Entry</h3>
            <div class="budget-selection" id="budgetSelection" style="margin-bottom: 2rem;">
                <div class="selection-container" style="display: flex; gap: 2rem; align-items: center; justify-content: center; padding: 2rem; background-color: #f8f9fa; border-radius: 8px;">
                    <div class="year-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Ethiopian Year:</label>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <button id="decreaseYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">◀</button>
                            <span id="ethiopianYear" style="padding: 8px 16px; background: white; border: 1px solid #ddd; border-radius: 4px; min-width: 80px; text-align: center; font-weight: bold;">2017</span>
                            <button id="increaseYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">▶</button>
                        </div>
                    </div>
                    <div class="quarter-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Select Quarter:</label>
                        <select id="hcfBudgetPeriod" style="padding: 8px 16px; border: 1px solid #ddd; border-radius: 4px; min-width: 300px;">
                            <option value="">Select Quarter</option>
                            <option value="q1">Quarter 1 (Hamle 2017 - Meskerem 2018)</option>
                            <option value="q2">Quarter 2 (Tikmt 2018 - Tahsas 2018)</option>
                            <option value="q3">Quarter 3 (Tir - Megabit)</option>
                            <option value="q4">Quarter 4 (Miyazia 2018 - Sene 2018)</option>
                        </select>
                    </div>
                    <div class="selection-actions">
                        <button id="proceedToBudget" class="btn btn-primary" style="padding: 10px 20px; margin-top: 1.5rem;">Proceed to Budget Entry</button>
                    </div>
                </div>
            </div>
            <div class="budget-data-entry" id="budgetDataEntry" style="display: none;">
                <div class="budget-controls" style="margin-bottom: 1rem;">
                    <button id="hcfBudgetBackBtn" class="btn btn-secondary" onclick="showBudgetSelection()" style="margin-right:8px;">Back to Selection</button>
                    <button id="hcfBudgetSaveBtn" class="btn btn-success">Save</button>
                </div>
                <table class="budget-table" style="width: 100%; border-collapse: collapse; margin-top: 1rem;">
                    <thead>
                        <tr style="background-color: #f8f9fa;">
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Category</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Government Treasury</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <input type="number" id="govtTreasury" step="0.01" style="width: 100px; text-align: right;" onchange="calculateTotals()">
                            </td>
                        </tr>
                        <tr>
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Medicine (1436)</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <input type="number" id="medicine1436" step="0.01" style="width: 100px; text-align: right;" onchange="calculateTotals()">
                            </td>
                        </tr>
                        <tr>
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Examination and treatment (1437)</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <input type="number" id="examTreatment1437" step="0.01" style="width: 100px; text-align: right;" onchange="calculateTotals()">
                            </td>
                        </tr>
                        <tr>
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Prepayment (1424)</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <input type="number" id="prepayment1424" step="0.01" style="width: 100px; text-align: right;" onchange="calculateTotals()">
                            </td>
                        </tr>
                        <tr>
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Special (1489)</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <input type="number" id="special1489" step="0.01" style="width: 100px; text-align: right;" onchange="calculateTotals()">
                            </td>
                        </tr>
                        <tr style="background-color: #e3f2fd;">
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Total Internal Revenue</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <span id="totalInternalRevenue" style="font-weight: bold;">0</span>
                            </td>
                        </tr>
                        <tr style="background-color: #f0f8ff;">
                            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Total Budget Allocated</strong></td>
                            <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                <span id="totalBudgetAllocated" style="font-weight: bold;">0</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    // Initialize Ethiopian year (2017 as default)
    let currentEthiopianYear = 2017;
    document.getElementById('ethiopianYear').textContent = currentEthiopianYear;
    
    // Setup year increment/decrement buttons
    document.getElementById('decreaseYear').addEventListener('click', () => {
        currentEthiopianYear--;
        document.getElementById('ethiopianYear').textContent = currentEthiopianYear;
        updateQuarterOptions(currentEthiopianYear);
    });
    
    document.getElementById('increaseYear').addEventListener('click', () => {
        currentEthiopianYear++;
        document.getElementById('ethiopianYear').textContent = currentEthiopianYear;
        updateQuarterOptions(currentEthiopianYear);
    });
    
    // Setup proceed button
    document.getElementById('proceedToBudget').addEventListener('click', () => {
        const selectedQuarter = document.getElementById('hcfBudgetPeriod').value;
        if (!selectedQuarter) {
            showToast('Please select a quarter first', 'error');
            return;
        }
        showBudgetForm(currentEthiopianYear, selectedQuarter);
    });
    
    // Initialize quarter options
    updateQuarterOptions(currentEthiopianYear);
}

function updateQuarterOptions(ethiopianYear) {
    const quarterSelect = document.getElementById('hcfBudgetPeriod');
    quarterSelect.innerHTML = '<option value="">Select Quarter</option>';
    
    const quarters = [
        { value: 'q1', label: `Quarter 1 (Hamle ${ethiopianYear} - Meskerem ${ethiopianYear + 1})` },
        { value: 'q2', label: `Quarter 2 (Tikmt ${ethiopianYear + 1} - Tahsas ${ethiopianYear + 1})` },
        { value: 'q3', label: `Quarter 3 (Tir ${ethiopianYear + 1} - Megabit ${ethiopianYear + 1})` },
        { value: 'q4', label: `Quarter 4 (Miyazia ${ethiopianYear + 1} - Sene ${ethiopianYear + 1})` }
    ];
    
    quarters.forEach(quarter => {
        const option = document.createElement('option');
        option.value = quarter.value;
        option.textContent = quarter.label;
        quarterSelect.appendChild(option);
    });
}

function showBudgetSelection() {
    document.getElementById('budgetSelection').style.display = 'block';
    document.getElementById('budgetDataEntry').style.display = 'none';
}

function showBudgetForm(ethiopianYear, selectedQuarter) {
    document.getElementById('budgetSelection').style.display = 'none';
    document.getElementById('budgetDataEntry').style.display = 'block';
    
    // Store the selected year and quarter for use in save/load operations
    window.selectedBudgetYear = ethiopianYear;
    window.selectedBudgetQuarter = selectedQuarter;
    
    // Add event listeners for load and save buttons
    setupHCFBudgetEventListeners();
}

function showHCFDataEntry() {
    const hcfContent = document.getElementById('hcfContent');
    hcfContent.innerHTML = `
        <div class="hcf-data-entry-section">
            <h3>HCF Data Entry</h3>
            <div class="hcf-actions" style="margin-bottom: 1rem; display: flex; gap: .75rem;">
                <button id="hcfBudgetBtn" class="btn btn-warning" onclick="showHCFBudget()">Budget</button>
                <button id="hcfReimbursedBtn" class="btn btn-info" onclick="showHCFReimbursed()">Reimbursed</button>
            </div>
            <div class="hcf-data-entry-content">
                <p>HCF Data Entry functionality will be implemented here.</p>
            </div>
        </div>
    `;
}

function calculateTotals() {
    // Calculate Total Internal Revenue
    const medicine = parseFloat(document.getElementById('medicine1436')?.value || 0);
    const examTreatment = parseFloat(document.getElementById('examTreatment1437')?.value || 0);
    const prepayment = parseFloat(document.getElementById('prepayment1424')?.value || 0);
    const special = parseFloat(document.getElementById('special1489')?.value || 0);
    
    const totalInternalRevenue = medicine + examTreatment + prepayment + special;
    document.getElementById('totalInternalRevenue').textContent = totalInternalRevenue.toFixed(2);
    
    // Calculate Total Budget Allocated
    const govtTreasury = parseFloat(document.getElementById('govtTreasury')?.value || 0);
    const totalBudgetAllocated = totalInternalRevenue + govtTreasury;
    document.getElementById('totalBudgetAllocated').textContent = totalBudgetAllocated.toFixed(2);
}

function setupHCFBudgetEventListeners() {
    const saveBtn = document.getElementById('hcfBudgetSaveBtn');
    
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const year = window.selectedBudgetYear;
            const period = window.selectedBudgetQuarter;
            if (!year || !period) {
                showToast('Please select both year and period', 'error');
                return;
            }
            
            const budgetData = {
                ethiopianYear: year,
                period: period,
                governmentTreasury: parseFloat(document.getElementById('govtTreasury')?.value || 0),
                medicine1436: parseFloat(document.getElementById('medicine1436')?.value || 0),
                examTreatment1437: parseFloat(document.getElementById('examTreatment1437')?.value || 0),
                prepayment1424: parseFloat(document.getElementById('prepayment1424')?.value || 0),
                special1489: parseFloat(document.getElementById('special1489')?.value || 0),
                totalInternalRevenue: parseFloat(document.getElementById('totalInternalRevenue')?.textContent || 0),
                totalBudgetAllocated: parseFloat(document.getElementById('totalBudgetAllocated')?.textContent || 0)
            };
            
            try {
                const response = await fetch('/api/hcf-budget/save', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(budgetData)
                });
                
                if (response.ok) {
                    const result = await response.json();
                    showToast(`Budget data saved successfully for Ethiopian Year ${year}, ${period}`, 'success');
                } else {
                    const error = await response.json();
                    showToast('Failed to save budget data: ' + (error.error || 'Unknown error'), 'error');
                }
            } catch (error) {
                showToast('Failed to save budget data: ' + error.message, 'error');
            }
        });
    }
}

// --- HCF Reimbursed Section ---
function showHCFReimbursed() {
    const hcfContent = document.getElementById('hcfContent');
    hcfContent.innerHTML = `
        <div class="hcf-exempted-credit-services-section" style="padding-bottom: 2rem;">
            <h3>HCF Exempted & Credit Services Data Entry</h3>
            <div class="exempted-credit-services-selection" id="exemptedCreditServicesSelection" style="margin-bottom: 2rem;">
                <div class="selection-container" style="display: flex; gap: 2rem; align-items: center; justify-content: center; padding: 2rem; background-color: #f8f9fa; border-radius: 8px;">
                    <div class="year-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Ethiopian Year:</label>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <button id="decreaseReimbursedYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">◀</button>
                            <span id="ethiopianReimbursedYear" style="padding: 8px 16px; background: white; border: 1px solid #ddd; border-radius: 4px; min-width: 80px; text-align: center; font-weight: bold;">2017</span>
                            <button id="increaseReimbursedYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">▶</button>
                        </div>
                    </div>
                    <div class="quarter-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Select Quarter:</label>
                        <select id="hcfReimbursedPeriod" style="padding: 8px 16px; border: 1px solid #ddd; border-radius: 4px; min-width: 300px;">
                            <option value="">Select Quarter</option>
                            <option value="q1">Quarter 1 (Hamle 2017 - Meskerem 2018)</option>
                            <option value="q2">Quarter 2 (Tikmt 2018 - Tahsas 2018)</option>
                            <option value="q3">Quarter 3 (Tir - Megabit)</option>
                            <option value="q4">Quarter 4 (Miyazia 2018 - Sene 2018)</option>
                        </select>
                    </div>
                    <div class="selection-actions">
                        <button id="proceedToReimbursed" class="btn btn-primary" style="padding: 10px 20px; margin-top: 1.5rem;">Proceed to Exempted & Credit Services Entry</button>
                    </div>
                </div>
            </div>
            <div class="exempted-credit-services-data-entry" id="exemptedCreditServicesDataEntry" style="display: none;">
                <div class="reimbursed-controls" style="margin-bottom: 1rem;">
                    <button id="hcfReimbursedBackBtn" class="btn btn-secondary" onclick="showReimbursedSelection()" style="margin-right:8px;">Back to Selection</button>
                    <button id="hcfReimbursedSaveBtn" class="btn btn-success">Save Exempted & Credit Services</button>
                </div>
                <div class="exempted-credit-services-tables" style="display: flex; flex-direction: column; gap: 2rem; margin-bottom: 2rem;">
                    <!-- Exempted Service Section -->
                    <div class="exempted-service-section">
                        <h4 style="background-color: #e3f2fd; padding: 8px; margin: 0 0 1rem 0; border-radius: 4px;">Exempted Service</h4>
                        <table class="reimbursed-table" style="width: 100%; border-collapse: collapse;">
                            <thead>
                                <tr style="background-color: #f8f9fa;">
                                    <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">SERVICE</th>
                                    <th style="border: 1px solid #ddd; padding: 8px; text-align: center;">NUMBER OF PATIENT</th>
                                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Total Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">CBHI</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedCBHIPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedCBHI" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">ANC</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedANCPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedANC" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">DELIVERY</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedDELIVERYPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedDELIVERY" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">PNC&Neonatal</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedPNCNeonatalPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedPNCNeonatal" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Staff</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedSTAFFPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedSTAFF" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Ca Screening</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedCaScreeningPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedCaScreening" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Family Planning</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedFamilyPlanningPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedFamilyPlanning" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Other</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="exemptedOtherPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="exemptedOther" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr style="background-color: #ffff00;">
                                    <td style="border: 1px solid #ddd; padding: 8px;"><strong>Total Exempted Service</strong></td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <span id="totalExemptedPatients" style="font-weight: bold;">0</span>
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <span id="totalExemptedService" style="font-weight: bold;">0.00</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- Credit Service Section -->
                    <div class="credit-service-section">
                        <h4 style="background-color: #6c757d; color: white; padding: 8px; margin: 0 0 1rem 0; border-radius: 4px;">Credit Service</h4>
                        <table class="reimbursed-table" style="width: 100%; border-collapse: collapse;">
                            <thead>
                                <tr style="background-color: #f8f9fa;">
                                    <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Service Type</th>
                                    <th style="border: 1px solid #ddd; padding: 8px; text-align: center;">NUMBER OF PATIENT</th>
                                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Total Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Military</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditMilitaryPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditMilitary" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Soldier</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditSoldierPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditSoldier" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Tele Workers</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditTeleWorkersPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditTeleWorkers" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Justice Workers</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditJusticeWorkersPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditJusticeWorkers" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Aparent Student</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditAparentStudentPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditAparentStudent" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Car Accident</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditCarAccidentPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditCarAccident" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Electricity Workers</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditElectricityWorkersPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditElectricityWorkers" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Prisoner</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditPrisonerPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditPrisoner" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr>
                                    <td style="border: 1px solid #ddd; padding: 8px;">Other</td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <input type="number" id="creditOtherPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <input type="number" id="creditOther" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateReimbursedTotals()">
                                    </td>
                                </tr>
                                <tr style="background-color: #ffff00;">
                                    <td style="border: 1px solid #ddd; padding: 8px;"><strong>Total Credit</strong></td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                        <span id="totalCreditPatients" style="font-weight: bold;">0</span>
                                    </td>
                                    <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                        <span id="totalCredit" style="font-weight: bold;">0.00</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <!-- TOTAL Internal REVENUE Section -->
                <div class="total-internal-revenue-section" style="margin-top: 1rem;">
                    <h4 style="background-color: #007bff; color: white; padding: 8px; margin: 0 0 1rem 0; border-radius: 4px;">TOTAL Internal REVENUE</h4>
                    <table class="reimbursed-table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background-color: #f8f9fa;">
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Category</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: center;">NUMBER OF PATIENT</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Total Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style="background-color: #007bff; color: white;">
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>TOTAL Internal REVENUE</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="totalInternalRevenuePatients" style="font-weight: bold; font-size: 1.1em;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="totalInternalRevenue" style="font-weight: bold; font-size: 1.1em;">0.00</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    // Initialize Ethiopian year (2017 as default)
    let currentEthiopianYear = 2017;
    document.getElementById('ethiopianReimbursedYear').textContent = currentEthiopianYear;
    
    // Setup year increment/decrement buttons
    document.getElementById('decreaseReimbursedYear').addEventListener('click', () => {
        currentEthiopianYear--;
        document.getElementById('ethiopianReimbursedYear').textContent = currentEthiopianYear;
        updateReimbursedQuarterOptions(currentEthiopianYear);
    });
    
    document.getElementById('increaseReimbursedYear').addEventListener('click', () => {
        currentEthiopianYear++;
        document.getElementById('ethiopianReimbursedYear').textContent = currentEthiopianYear;
        updateReimbursedQuarterOptions(currentEthiopianYear);
    });
    
    // Setup proceed button
    document.getElementById('proceedToReimbursed').addEventListener('click', () => {
        const selectedQuarter = document.getElementById('hcfReimbursedPeriod').value;
        if (!selectedQuarter) {
            showToast('Please select a quarter first', 'error');
            return;
        }
        showExemptedCreditServicesForm(currentEthiopianYear, selectedQuarter);
    });
    
    // Initialize quarter options
    updateReimbursedQuarterOptions(currentEthiopianYear);
}

function updateReimbursedQuarterOptions(ethiopianYear) {
    const quarterSelect = document.getElementById('hcfReimbursedPeriod');
    quarterSelect.innerHTML = '<option value="">Select Quarter</option>';
    
    const quarters = [
        { value: 'q1', label: `Quarter 1 (Hamle ${ethiopianYear} - Meskerem ${ethiopianYear + 1})` },
        { value: 'q2', label: `Quarter 2 (Tikmt ${ethiopianYear + 1} - Tahsas ${ethiopianYear + 1})` },
        { value: 'q3', label: `Quarter 3 (Tir ${ethiopianYear + 1} - Megabit ${ethiopianYear + 1})` },
        { value: 'q4', label: `Quarter 4 (Miyazia ${ethiopianYear + 1} - Sene ${ethiopianYear + 1})` }
    ];
    
    quarters.forEach(quarter => {
        const option = document.createElement('option');
        option.value = quarter.value;
        option.textContent = quarter.label;
        quarterSelect.appendChild(option);
    });
}

function updateRevenueExpenditureQuarterOptions(ethiopianYear) {
    const quarterSelect = document.getElementById('hcfRevenueExpenditurePeriod');
    quarterSelect.innerHTML = '<option value="">Select Quarter</option>';
    
    const quarters = [
        { value: 'q1', label: `Quarter 1 (Hamle ${ethiopianYear} - Meskerem ${ethiopianYear + 1})` },
        { value: 'q2', label: `Quarter 2 (Tikmt ${ethiopianYear + 1} - Tahsas ${ethiopianYear + 1})` },
        { value: 'q3', label: `Quarter 3 (Tir ${ethiopianYear + 1} - Megabit ${ethiopianYear + 1})` },
        { value: 'q4', label: `Quarter 4 (Miyazia ${ethiopianYear + 1} - Sene ${ethiopianYear + 1})` }
    ];
    
    quarters.forEach(quarter => {
        const option = document.createElement('option');
        option.value = quarter.value;
        option.textContent = quarter.label;
        quarterSelect.appendChild(option);
    });
}

function showExemptedCreditServicesSelection() {
    document.getElementById('exemptedCreditServicesSelection').style.display = 'block';
    document.getElementById('exemptedCreditServicesDataEntry').style.display = 'none';
}

function showExemptedCreditServicesForm(ethiopianYear, selectedQuarter) {
    document.getElementById('exemptedCreditServicesSelection').style.display = 'none';
    document.getElementById('exemptedCreditServicesDataEntry').style.display = 'block';
    
    // Store the selected year and quarter for use in save operations
    window.selectedExemptedCreditServicesYear = ethiopianYear;
    window.selectedExemptedCreditServicesQuarter = selectedQuarter;
    
    // Add event listeners for save button
    setupHCFExemptedCreditServicesEventListeners();
}

function calculateReimbursedTotals() {
    // Calculate Exempted Service totals
    const exemptedCBHI = parseFloat(document.getElementById('exemptedCBHI')?.value || 0);
    const exemptedANC = parseFloat(document.getElementById('exemptedANC')?.value || 0);
    const exemptedDELIVERY = parseFloat(document.getElementById('exemptedDELIVERY')?.value || 0);
    const exemptedPNCNeonatal = parseFloat(document.getElementById('exemptedPNCNeonatal')?.value || 0);
    const exemptedSTAFF = parseFloat(document.getElementById('exemptedSTAFF')?.value || 0);
    const exemptedCaScreening = parseFloat(document.getElementById('exemptedCaScreening')?.value || 0);
    const exemptedFamilyPlanning = parseFloat(document.getElementById('exemptedFamilyPlanning')?.value || 0);
    const exemptedOther = parseFloat(document.getElementById('exemptedOther')?.value || 0);
    
    const totalExemptedService = exemptedCBHI + exemptedANC + exemptedDELIVERY + exemptedPNCNeonatal + 
                                exemptedSTAFF + exemptedCaScreening + exemptedFamilyPlanning + exemptedOther;
    document.getElementById('totalExemptedService').textContent = totalExemptedService.toFixed(2);
    
    // Calculate Exempted Service patient counts
    const exemptedCBHIPatients = parseInt(document.getElementById('exemptedCBHIPatients')?.value || 0);
    const exemptedANCPatients = parseInt(document.getElementById('exemptedANCPatients')?.value || 0);
    const exemptedDELIVERYPatients = parseInt(document.getElementById('exemptedDELIVERYPatients')?.value || 0);
    const exemptedPNCNeonatalPatients = parseInt(document.getElementById('exemptedPNCNeonatalPatients')?.value || 0);
    const exemptedSTAFFPatients = parseInt(document.getElementById('exemptedSTAFFPatients')?.value || 0);
    const exemptedCaScreeningPatients = parseInt(document.getElementById('exemptedCaScreeningPatients')?.value || 0);
    const exemptedFamilyPlanningPatients = parseInt(document.getElementById('exemptedFamilyPlanningPatients')?.value || 0);
    const exemptedOtherPatients = parseInt(document.getElementById('exemptedOtherPatients')?.value || 0);
    
    const totalExemptedPatients = exemptedCBHIPatients + exemptedANCPatients + exemptedDELIVERYPatients + exemptedPNCNeonatalPatients + 
                                 exemptedSTAFFPatients + exemptedCaScreeningPatients + exemptedFamilyPlanningPatients + exemptedOtherPatients;
    document.getElementById('totalExemptedPatients').textContent = totalExemptedPatients;
    
    // Calculate Credit Service totals
    const creditMilitary = parseFloat(document.getElementById('creditMilitary')?.value || 0);
    const creditSoldier = parseFloat(document.getElementById('creditSoldier')?.value || 0);
    const creditTeleWorkers = parseFloat(document.getElementById('creditTeleWorkers')?.value || 0);
    const creditJusticeWorkers = parseFloat(document.getElementById('creditJusticeWorkers')?.value || 0);
    const creditAparentStudent = parseFloat(document.getElementById('creditAparentStudent')?.value || 0);
    const creditCarAccident = parseFloat(document.getElementById('creditCarAccident')?.value || 0);
    const creditElectricityWorkers = parseFloat(document.getElementById('creditElectricityWorkers')?.value || 0);
    const creditPrisoner = parseFloat(document.getElementById('creditPrisoner')?.value || 0);
    const creditOther = parseFloat(document.getElementById('creditOther')?.value || 0);
    
    const totalCredit = creditMilitary + creditSoldier + creditTeleWorkers + creditJusticeWorkers + 
                       creditAparentStudent + creditCarAccident + creditElectricityWorkers + creditPrisoner + creditOther;
    document.getElementById('totalCredit').textContent = totalCredit.toFixed(2);
    
    // Calculate Credit Service patient counts
    const creditMilitaryPatients = parseInt(document.getElementById('creditMilitaryPatients')?.value || 0);
    const creditSoldierPatients = parseInt(document.getElementById('creditSoldierPatients')?.value || 0);
    const creditTeleWorkersPatients = parseInt(document.getElementById('creditTeleWorkersPatients')?.value || 0);
    const creditJusticeWorkersPatients = parseInt(document.getElementById('creditJusticeWorkersPatients')?.value || 0);
    const creditAparentStudentPatients = parseInt(document.getElementById('creditAparentStudentPatients')?.value || 0);
    const creditCarAccidentPatients = parseInt(document.getElementById('creditCarAccidentPatients')?.value || 0);
    const creditElectricityWorkersPatients = parseInt(document.getElementById('creditElectricityWorkersPatients')?.value || 0);
    const creditPrisonerPatients = parseInt(document.getElementById('creditPrisonerPatients')?.value || 0);
    const creditOtherPatients = parseInt(document.getElementById('creditOtherPatients')?.value || 0);
    
    const totalCreditPatients = creditMilitaryPatients + creditSoldierPatients + creditTeleWorkersPatients + creditJusticeWorkersPatients + 
                               creditAparentStudentPatients + creditCarAccidentPatients + creditElectricityWorkersPatients + creditPrisonerPatients + creditOtherPatients;
    document.getElementById('totalCreditPatients').textContent = totalCreditPatients;
    
    // Calculate TOTAL Internal REVENUE = Total Exempted Service + Total Credit
    const totalInternalRevenue = totalExemptedService + totalCredit;
    const totalInternalRevenuePatients = totalExemptedPatients + totalCreditPatients;
    
    document.getElementById('totalInternalRevenue').textContent = totalInternalRevenue.toFixed(2);
    document.getElementById('totalInternalRevenuePatients').textContent = totalInternalRevenuePatients;
}

function setupHCFExemptedCreditServicesEventListeners() {
    const saveBtn = document.getElementById('hcfReimbursedSaveBtn');
    
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const year = window.selectedReimbursedYear;
            const period = window.selectedReimbursedQuarter;
            if (!year || !period) {
                showToast('Please select both year and period', 'error');
                return;
            }
            
            const exemptedCreditData = {
                ethiopianYear: year,
                period: period,
                // Exempted Service data
                exemptedCBHIPatients: parseInt(document.getElementById('exemptedCBHIPatients')?.value || 0),
                exemptedCBHI: parseFloat(document.getElementById('exemptedCBHI')?.value || 0),
                exemptedANCPatients: parseInt(document.getElementById('exemptedANCPatients')?.value || 0),
                exemptedANC: parseFloat(document.getElementById('exemptedANC')?.value || 0),
                exemptedDELIVERYPatients: parseInt(document.getElementById('exemptedDELIVERYPatients')?.value || 0),
                exemptedDELIVERY: parseFloat(document.getElementById('exemptedDELIVERY')?.value || 0),
                exemptedPNCNeonatalPatients: parseInt(document.getElementById('exemptedPNCNeonatalPatients')?.value || 0),
                exemptedPNCNeonatal: parseFloat(document.getElementById('exemptedPNCNeonatal')?.value || 0),
                exemptedSTAFFPatients: parseInt(document.getElementById('exemptedSTAFFPatients')?.value || 0),
                exemptedSTAFF: parseFloat(document.getElementById('exemptedSTAFF')?.value || 0),
                exemptedCaScreeningPatients: parseInt(document.getElementById('exemptedCaScreeningPatients')?.value || 0),
                exemptedCaScreening: parseFloat(document.getElementById('exemptedCaScreening')?.value || 0),
                exemptedFamilyPlanningPatients: parseInt(document.getElementById('exemptedFamilyPlanningPatients')?.value || 0),
                exemptedFamilyPlanning: parseFloat(document.getElementById('exemptedFamilyPlanning')?.value || 0),
                exemptedOtherPatients: parseInt(document.getElementById('exemptedOtherPatients')?.value || 0),
                exemptedOther: parseFloat(document.getElementById('exemptedOther')?.value || 0),
                // Credit Service data
                creditMilitaryPatients: parseInt(document.getElementById('creditMilitaryPatients')?.value || 0),
                creditMilitary: parseFloat(document.getElementById('creditMilitary')?.value || 0),
                creditSoldierPatients: parseInt(document.getElementById('creditSoldierPatients')?.value || 0),
                creditSoldier: parseFloat(document.getElementById('creditSoldier')?.value || 0),
                creditTeleWorkersPatients: parseInt(document.getElementById('creditTeleWorkersPatients')?.value || 0),
                creditTeleWorkers: parseFloat(document.getElementById('creditTeleWorkers')?.value || 0),
                creditJusticeWorkersPatients: parseInt(document.getElementById('creditJusticeWorkersPatients')?.value || 0),
                creditJusticeWorkers: parseFloat(document.getElementById('creditJusticeWorkers')?.value || 0),
                creditAparentStudentPatients: parseInt(document.getElementById('creditAparentStudentPatients')?.value || 0),
                creditAparentStudent: parseFloat(document.getElementById('creditAparentStudent')?.value || 0),
                creditCarAccidentPatients: parseInt(document.getElementById('creditCarAccidentPatients')?.value || 0),
                creditCarAccident: parseFloat(document.getElementById('creditCarAccident')?.value || 0),
                creditElectricityWorkersPatients: parseInt(document.getElementById('creditElectricityWorkersPatients')?.value || 0),
                creditElectricityWorkers: parseFloat(document.getElementById('creditElectricityWorkers')?.value || 0),
                creditPrisonerPatients: parseInt(document.getElementById('creditPrisonerPatients')?.value || 0),
                creditPrisoner: parseFloat(document.getElementById('creditPrisoner')?.value || 0),
                creditOtherPatients: parseInt(document.getElementById('creditOtherPatients')?.value || 0),
                creditOther: parseFloat(document.getElementById('creditOther')?.value || 0),
                // Calculated totals
                totalExemptedPatients: parseInt(document.getElementById('totalExemptedPatients')?.textContent || 0),
                totalExemptedService: parseFloat(document.getElementById('totalExemptedService')?.textContent || 0),
                totalCreditPatients: parseInt(document.getElementById('totalCreditPatients')?.textContent || 0),
                totalCredit: parseFloat(document.getElementById('totalCredit')?.textContent || 0),
                totalInternalRevenuePatients: parseInt(document.getElementById('totalInternalRevenuePatients')?.textContent || 0),
                totalInternalRevenue: parseFloat(document.getElementById('totalInternalRevenue')?.textContent || 0)
            };
            
            try {
                const response = await fetch('/api/hcf-exempted-credit-services/save', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(exemptedCreditData)
                });
                
                if (response.ok) {
                    const result = await response.json();
                    showToast(`Exempted & Credit Services data saved successfully for Ethiopian Year ${year}, ${period}`, 'success');
                } else {
                    const error = await response.json();
                    showToast('Failed to save Exempted & Credit Services data: ' + (error.error || 'Unknown error'), 'error');
                }
            } catch (error) {
                showToast('Failed to save Exempted & Credit Services data: ' + error.message, 'error');
            }
        });
    }
}

// --- HCF Revenue Expenditure Section ---
function showHCFRevenueExpenditure() {
    const hcfContent = document.getElementById('hcfContent');
    hcfContent.innerHTML = `
        <div class="hcf-revenue-expenditure-section" style="padding-bottom: 2rem;">
            <h3>HCF Revenue Expenditure Data Entry</h3>
            <div class="revenue-expenditure-selection" id="revenueExpenditureSelection" style="margin-bottom: 2rem;">
                <div class="selection-container" style="display: flex; gap: 2rem; align-items: center; justify-content: center; padding: 2rem; background-color: #f8f9fa; border-radius: 8px;">
                    <div class="year-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Ethiopian Year:</label>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <button id="decreaseRevenueExpenditureYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">◀</button>
                            <span id="ethiopianRevenueExpenditureYear" style="padding: 8px 16px; background: white; border: 1px solid #ddd; border-radius: 4px; min-width: 80px; text-align: center; font-weight: bold;">2017</span>
                            <button id="increaseRevenueExpenditureYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">▶</button>
                        </div>
                    </div>
                    <div class="quarter-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Select Quarter:</label>
                        <select id="hcfRevenueExpenditurePeriod" style="padding: 8px 16px; border: 1px solid #ddd; border-radius: 4px; min-width: 300px;">
                            <option value="">Select Quarter</option>
                            <option value="q1">Quarter 1 (Hamle 2017 - Meskerem 2018)</option>
                            <option value="q2">Quarter 2 (Tikmt 2018 - Tahsas 2018)</option>
                            <option value="q3">Quarter 3 (Tir - Megabit)</option>
                            <option value="q4">Quarter 4 (Miyazia 2018 - Sene 2018)</option>
                        </select>
                    </div>
                    <div class="selection-actions">
                        <button id="proceedToRevenueExpenditure" class="btn btn-primary" style="padding: 10px 20px; margin-top: 1.5rem;">Proceed to Revenue Expenditure Entry</button>
                    </div>
                </div>
            </div>
            <div class="revenue-expenditure-data-entry" id="revenueExpenditureDataEntry" style="display: none;">
                <div class="revenue-expenditure-controls" style="margin-bottom: 1rem;">
                    <button id="hcfRevenueExpenditureBackBtn" class="btn btn-secondary" onclick="showRevenueExpenditureSelection()" style="margin-right:8px;">Back to Selection</button>
                    <button id="hcfRevenueExpenditureSaveBtn" class="btn btn-success">Save</button>
                </div>
                <div class="revenue-expenditure-table-container" style="margin-bottom: 2rem;">
                    <table class="revenue-expenditure-table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background-color: #f8f9fa;">
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Category</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: center;">NUMBER OF PATIENT</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Medicine (1436)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <input type="number" id="revenueExpenditureMedicinePatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <input type="number" id="revenueExpenditureMedicine" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Examination and treatment (1437)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <input type="number" id="revenueExpenditureExamTreatmentPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <input type="number" id="revenueExpenditureExamTreatment" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Prepayment (1424)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <input type="number" id="revenueExpenditurePrepaymentPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <input type="number" id="revenueExpenditurePrepayment" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Special (1489)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <input type="number" id="revenueExpenditureSpecialPatients" min="0" style="width: 80px; text-align: center; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <input type="number" id="revenueExpenditureSpecial" step="0.01" style="width: 100px; text-align: right; padding: 4px;" onchange="calculateRevenueExpenditureTotals()">
                                </td>
                            </tr>
                            <tr style="background-color: #e3f2fd;">
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Total</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="totalRevenueExpenditurePatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="totalRevenueExpenditure" style="font-weight: bold; font-size: 1.1em;">0</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    // Initialize Ethiopian year (2017 as default)
    let currentEthiopianYear = 2017;
    document.getElementById('ethiopianRevenueExpenditureYear').textContent = currentEthiopianYear;
    
    // Set up year navigation
    document.getElementById('decreaseRevenueExpenditureYear').addEventListener('click', () => {
        currentEthiopianYear--;
        document.getElementById('ethiopianRevenueExpenditureYear').textContent = currentEthiopianYear;
        updateRevenueExpenditureQuarterOptions(currentEthiopianYear);
    });
    
    document.getElementById('increaseRevenueExpenditureYear').addEventListener('click', () => {
        currentEthiopianYear++;
        document.getElementById('ethiopianRevenueExpenditureYear').textContent = currentEthiopianYear;
        updateRevenueExpenditureQuarterOptions(currentEthiopianYear);
    });
    
    // Set up proceed button
    document.getElementById('proceedToRevenueExpenditure').addEventListener('click', () => {
        const selectedQuarter = document.getElementById('hcfRevenueExpenditurePeriod').value;
        if (!selectedQuarter) {
            showToast('Please select a quarter', 'error');
            return;
        }
        showRevenueExpenditureForm(currentEthiopianYear, selectedQuarter);
    });
    
    // Initialize quarter options
    updateRevenueExpenditureQuarterOptions(currentEthiopianYear);
}

function showRevenueExpenditureSelection() {
    document.getElementById('revenueExpenditureSelection').style.display = 'block';
    document.getElementById('revenueExpenditureDataEntry').style.display = 'none';
}

function showRevenueExpenditureForm(ethiopianYear, selectedQuarter) {
    document.getElementById('revenueExpenditureSelection').style.display = 'none';
    document.getElementById('revenueExpenditureDataEntry').style.display = 'block';
    
    // Store the selected year and quarter for use in save operations
    window.selectedRevenueExpenditureYear = ethiopianYear;
    window.selectedRevenueExpenditureQuarter = selectedQuarter;
    
    // Add event listeners for save button
    setupHCFRevenueExpenditureEventListeners();
}

function calculateRevenueExpenditureTotals() {
    // Calculate Total Revenue Expenditure from the 4 data elements
    const medicine = parseFloat(document.getElementById('revenueExpenditureMedicine')?.value || 0);
    const examTreatment = parseFloat(document.getElementById('revenueExpenditureExamTreatment')?.value || 0);
    const prepayment = parseFloat(document.getElementById('revenueExpenditurePrepayment')?.value || 0);
    const special = parseFloat(document.getElementById('revenueExpenditureSpecial')?.value || 0);
    
    const totalRevenueExpenditure = medicine + examTreatment + prepayment + special;
    document.getElementById('totalRevenueExpenditure').textContent = totalRevenueExpenditure.toFixed(2);
    
    // Calculate Total Patient Count from the 4 data elements
    const medicinePatients = parseInt(document.getElementById('revenueExpenditureMedicinePatients')?.value || 0);
    const examTreatmentPatients = parseInt(document.getElementById('revenueExpenditureExamTreatmentPatients')?.value || 0);
    const prepaymentPatients = parseInt(document.getElementById('revenueExpenditurePrepaymentPatients')?.value || 0);
    const specialPatients = parseInt(document.getElementById('revenueExpenditureSpecialPatients')?.value || 0);
    
    const totalRevenueExpenditurePatients = medicinePatients + examTreatmentPatients + prepaymentPatients + specialPatients;
    document.getElementById('totalRevenueExpenditurePatients').textContent = totalRevenueExpenditurePatients;
}

function setupHCFRevenueExpenditureEventListeners() {
    const saveBtn = document.getElementById('hcfRevenueExpenditureSaveBtn');
    
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const year = window.selectedRevenueExpenditureYear;
            const period = window.selectedRevenueExpenditureQuarter;
            if (!year || !period) {
                showToast('Please select both year and period', 'error');
                return;
            }
            
            const revenueExpenditureData = {
                ethiopianYear: year,
                period: period,
                // Patient counts
                medicinePatients: parseInt(document.getElementById('revenueExpenditureMedicinePatients')?.value || 0),
                examTreatmentPatients: parseInt(document.getElementById('revenueExpenditureExamTreatmentPatients')?.value || 0),
                prepaymentPatients: parseInt(document.getElementById('revenueExpenditurePrepaymentPatients')?.value || 0),
                specialPatients: parseInt(document.getElementById('revenueExpenditureSpecialPatients')?.value || 0),
                totalPatients: parseInt(document.getElementById('totalRevenueExpenditurePatients')?.textContent || 0),
                // Amounts
                // Revenue Expenditure data - 4 data elements
                medicine: parseFloat(document.getElementById('revenueExpenditureMedicine')?.value || 0),
                examTreatment: parseFloat(document.getElementById('revenueExpenditureExamTreatment')?.value || 0),
                prepayment: parseFloat(document.getElementById('revenueExpenditurePrepayment')?.value || 0),
                special: parseFloat(document.getElementById('revenueExpenditureSpecial')?.value || 0),
                // Total Revenue Expenditure
                totalRevenueExpenditure: parseFloat(document.getElementById('totalRevenueExpenditure')?.textContent || 0)
            };
            
            try {
                const response = await fetch('/api/hcf-revenue-expenditure/save', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(revenueExpenditureData)
                });
                
                if (response.ok) {
                    const result = await response.json();
                    showToast(`Revenue Expenditure data saved successfully for Ethiopian Year ${year}, ${period}`, 'success');
                } else {
                    const error = await response.json();
                    showToast('Failed to save revenue expenditure data: ' + (error.error || 'Unknown error'), 'error');
                }
            } catch (error) {
                showToast('Failed to save revenue expenditure data: ' + error.message, 'error');
            }
        });
    }
}

// --- HCF Internal Revenue Report Section ---
function showHCFInternalRevenue() {
    const hcfContent = document.getElementById('hcfContent');
    hcfContent.innerHTML = `
        <div class="hcf-internal-revenue-section" style="padding-bottom: 2rem;">
            <h3>HCF Internal Revenue Report</h3>
            <div class="internal-revenue-selection" id="internalRevenueSelection" style="margin-bottom: 2rem;">
                <div class="selection-container" style="display: flex; gap: 2rem; align-items: center; justify-content: center; padding: 2rem; background-color: #f8f9fa; border-radius: 8px;">
                    <div class="year-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Ethiopian Year:</label>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <button id="decreaseInternalRevenueYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">◀</button>
                            <span id="ethiopianInternalRevenueYear" style="padding: 8px 16px; background: white; border: 1px solid #ddd; border-radius: 4px; min-width: 80px; text-align: center; font-weight: bold;">2017</span>
                            <button id="increaseInternalRevenueYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">▶</button>
                        </div>
                    </div>
                    <div class="quarter-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Select Quarter:</label>
                        <select id="hcfInternalRevenuePeriod" style="padding: 8px 16px; border: 1px solid #ddd; border-radius: 4px; min-width: 300px;">
                            <option value="">Select Quarter</option>
                            <option value="Quarter 1">Quarter 1 (Hamle 2017 - Meskerem 2018)</option>
                            <option value="Quarter 2">Quarter 2 (Tikmt 2018 - Tahsas 2018)</option>
                            <option value="Quarter 3">Quarter 3 (Tir - Megabit)</option>
                            <option value="Quarter 4">Quarter 4 (Miyazia 2018 - Sene 2018)</option>
                        </select>
                    </div>
                    <div class="selection-actions">
                        <button id="generateInternalRevenueReport" class="btn btn-primary" style="padding: 10px 20px; margin-top: 1.5rem;">Generate Internal Revenue Report</button>
                    </div>
                </div>
            </div>
            <div class="internal-revenue-report" id="internalRevenueReport" style="display: none;">
                <div class="report-controls" style="margin-bottom: 1rem;">
                    <button id="hcfInternalRevenueBackBtn" class="btn btn-secondary" onclick="showInternalRevenueSelection()" style="margin-right:8px;">Back to Selection</button>
                    <button id="hcfInternalRevenueExportBtn" class="btn btn-success">Export Report</button>
                </div>
                <div class="report-summary" style="margin-bottom: 2rem; padding: 1rem; background-color: #e3f2fd; border-radius: 8px;">
                    <h4>Report Summary</h4>
                    <p><strong>Ethiopian Year:</strong> <span id="reportYear"></span></p>
                    <p><strong>Quarter:</strong> <span id="reportQuarter"></span></p>
                    <p><strong>Generated:</strong> <span id="reportGenerated"></span></p>
                </div>
                <div class="internal-revenue-table-container">
                    <h4 style="background-color: #f8f9fa; padding: 8px; margin: 0 0 1rem 0; border-radius: 4px;">Internal Revenue Report</h4>
                    <table class="internal-revenue-table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background-color: #f8f9fa;">
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Budget Code</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Medicine (1436)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="medicine1436Total" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Examination and treatment (1437)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="examTreatment1437Total" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Prepayment (1424)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="prepayment1424Total" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Special (1489)</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="special1489Total" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr style="background-color: #e3f2fd;">
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Total Internal Revenue</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="totalInternalRevenue" style="font-weight: bold; font-size: 1.1em;">0.00</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    // Initialize Ethiopian year (2017 as default)
    let currentEthiopianYear = 2017;
    document.getElementById('ethiopianInternalRevenueYear').textContent = currentEthiopianYear;
    
    // Set up year navigation
    document.getElementById('decreaseInternalRevenueYear').addEventListener('click', () => {
        currentEthiopianYear--;
        document.getElementById('ethiopianInternalRevenueYear').textContent = currentEthiopianYear;
        updateInternalRevenueQuarterOptions(currentEthiopianYear);
    });
    
    document.getElementById('increaseInternalRevenueYear').addEventListener('click', () => {
        currentEthiopianYear++;
        document.getElementById('ethiopianInternalRevenueYear').textContent = currentEthiopianYear;
        updateInternalRevenueQuarterOptions(currentEthiopianYear);
    });
    
    // Set up generate report button
    document.getElementById('generateInternalRevenueReport').addEventListener('click', () => {
        const selectedQuarter = document.getElementById('hcfInternalRevenuePeriod').value;
        if (!selectedQuarter) {
            showToast('Please select a quarter', 'error');
            return;
        }
        generateInternalRevenueReport(currentEthiopianYear, selectedQuarter);
    });
    
    // Initialize quarter options
    updateInternalRevenueQuarterOptions(currentEthiopianYear);
}

function updateInternalRevenueQuarterOptions(ethiopianYear) {
    const quarterSelect = document.getElementById('hcfInternalRevenuePeriod');
    quarterSelect.innerHTML = '<option value="">Select Quarter</option>';
    
    const quarters = [
        { value: 'Quarter 1', label: `Quarter 1 (Hamle ${ethiopianYear} - Meskerem ${ethiopianYear + 1})` },
        { value: 'Quarter 2', label: `Quarter 2 (Tikmt ${ethiopianYear + 1} - Tahsas ${ethiopianYear + 1})` },
        { value: 'Quarter 3', label: `Quarter 3 (Tir ${ethiopianYear + 1} - Megabit ${ethiopianYear + 1})` },
        { value: 'Quarter 4', label: `Quarter 4 (Miyazia ${ethiopianYear + 1} - Sene ${ethiopianYear + 1})` }
    ];
    
    quarters.forEach(quarter => {
        const option = document.createElement('option');
        option.value = quarter.value;
        option.textContent = quarter.label;
        quarterSelect.appendChild(option);
    });
}

function showInternalRevenueSelection() {
    document.getElementById('internalRevenueSelection').style.display = 'block';
    document.getElementById('internalRevenueReport').style.display = 'none';
}

async function generateInternalRevenueReport(ethiopianYear, selectedQuarter) {
    document.getElementById('internalRevenueSelection').style.display = 'none';
    document.getElementById('internalRevenueReport').style.display = 'block';
    
    // Update report summary
    document.getElementById('reportYear').textContent = ethiopianYear;
    document.getElementById('reportQuarter').textContent = selectedQuarter;
    document.getElementById('reportGenerated').textContent = new Date().toLocaleString();
    
    try {
        // Fetch HCF Budget data from database
        const hcfBudgetResponse = await fetch(`/api/hcf-budget?year=${ethiopianYear}&period=${encodeURIComponent(selectedQuarter)}`);
        let hcfBudgetData = null;
        if (hcfBudgetResponse.ok) {
            hcfBudgetData = await hcfBudgetResponse.json();
        } else {
            console.warn('HCF Budget API returned:', hcfBudgetResponse.status, hcfBudgetResponse.statusText);
        }
        
        // Fetch CBHI Utilization data from database
        const cbhiUtilizationResponse = await fetch(`/api/cbhi-utilization?year=${ethiopianYear}&period=${encodeURIComponent(selectedQuarter)}`);
        let cbhiUtilizationData = null;
        if (cbhiUtilizationResponse.ok) {
            cbhiUtilizationData = await cbhiUtilizationResponse.json();
        } else {
            console.warn('CBHI Utilization API returned:', cbhiUtilizationResponse.status, cbhiUtilizationResponse.statusText);
        }
        
        // Extract values from HCF Budget data
        const hcfBudget = {
            medicine1436: hcfBudgetData?.medicine1436 || 0,
            examTreatment1437: hcfBudgetData?.examTreatment1437 || 0,
            prepayment1424: hcfBudgetData?.prepayment1424 || 0,
            special1489: hcfBudgetData?.special1489 || 0
        };
        
        // Extract values from CBHI Utilization data
        const cbhiUtilization = {
            medicine: cbhiUtilizationData?.medicine || 0,
            otherServices: cbhiUtilizationData?.otherServices || 0,
            cardConsultation: cbhiUtilizationData?.cardConsultation || 0,
            laboratory: cbhiUtilizationData?.laboratory || 0
        };
        
        // Calculate Medicine (1436) = HCF Budget Medicine + CBHI Medicine + CBHI Other Services
        const medicine1436Total = hcfBudget.medicine1436 + cbhiUtilization.medicine + cbhiUtilization.otherServices;
        
        // Calculate Examination and treatment (1437) = HCF Budget Exam Treatment + CBHI Card/Consultation + CBHI Laboratory
        const examTreatment1437Total = hcfBudget.examTreatment1437 + cbhiUtilization.cardConsultation + cbhiUtilization.laboratory;
        
        // Calculate Prepayment (1424) = HCF Budget Prepayment
        const prepayment1424Total = hcfBudget.prepayment1424;
        
        // Calculate Special (1489) = HCF Budget Special
        const special1489Total = hcfBudget.special1489;
        
        // Calculate Total Internal Revenue
        const totalInternalRevenue = medicine1436Total + examTreatment1437Total + prepayment1424Total + special1489Total;
        
        // Update the display with actual data
        document.getElementById('medicine1436Total').textContent = medicine1436Total.toFixed(2);
        document.getElementById('examTreatment1437Total').textContent = examTreatment1437Total.toFixed(2);
        document.getElementById('prepayment1424Total').textContent = prepayment1424Total.toFixed(2);
        document.getElementById('special1489Total').textContent = special1489Total.toFixed(2);
        document.getElementById('totalInternalRevenue').textContent = totalInternalRevenue.toFixed(2);
        
        showToast(`Internal Revenue Report generated for Ethiopian Year ${ethiopianYear}, ${selectedQuarter}`, 'success');
        
    } catch (error) {
        console.error('Error generating Internal Revenue Report:', error);
        showToast('Error generating report. Please try again.', 'error');
        
        // Set default values if data fetch fails
        document.getElementById('medicine1436Total').textContent = '0.00';
        document.getElementById('examTreatment1437Total').textContent = '0.00';
        document.getElementById('prepayment1424Total').textContent = '0.00';
        document.getElementById('special1489Total').textContent = '0.00';
        document.getElementById('totalInternalRevenue').textContent = '0.00';
    }
}

// --- HCF Exempted Service Report Section ---
function showHCFExemptedService() {
    const hcfContent = document.getElementById('hcfContent');
    hcfContent.innerHTML = `
        <div class="hcf-exempted-service-section" style="padding-bottom: 2rem;">
            <h3>HCF Exempted Service Report</h3>
            <div class="exempted-service-selection" id="exemptedServiceSelection" style="margin-bottom: 2rem;">
                <div class="selection-container" style="display: flex; gap: 2rem; align-items: center; justify-content: center; padding: 2rem; background-color: #f8f9fa; border-radius: 8px;">
                    <div class="year-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Ethiopian Year:</label>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <button id="decreaseExemptedServiceYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">◀</button>
                            <span id="ethiopianExemptedServiceYear" style="padding: 8px 16px; background: white; border: 1px solid #ddd; border-radius: 4px; min-width: 80px; text-align: center; font-weight: bold;">2017</span>
                            <button id="increaseExemptedServiceYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">▶</button>
                        </div>
                    </div>
                    <div class="quarter-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Select Quarter:</label>
                        <select id="hcfExemptedServicePeriod" style="padding: 8px 16px; border: 1px solid #ddd; border-radius: 4px; min-width: 300px;">
                            <option value="">Select Quarter</option>
                            <option value="Quarter 1">Quarter 1 (Hamle 2017 - Meskerem 2018)</option>
                            <option value="Quarter 2">Quarter 2 (Tikmt 2018 - Tahsas 2018)</option>
                            <option value="Quarter 3">Quarter 3 (Tir - Megabit)</option>
                            <option value="Quarter 4">Quarter 4 (Miyazia 2018 - Sene 2018)</option>
                        </select>
                    </div>
                    <div class="selection-actions">
                        <button id="generateExemptedServiceReport" class="btn btn-primary" style="padding: 10px 20px; margin-top: 1.5rem;">Generate Exempted Service Report</button>
                    </div>
                </div>
            </div>
            <div class="exempted-service-report" id="exemptedServiceReport" style="display: none;">
                <div class="report-controls" style="margin-bottom: 1rem;">
                    <button id="hcfExemptedServiceBackBtn" class="btn btn-secondary" onclick="showExemptedServiceSelection()" style="margin-right:8px;">Back to Selection</button>
                    <button id="hcfExemptedServiceExportBtn" class="btn btn-success">Export Report</button>
                </div>
                <div class="report-summary" style="margin-bottom: 2rem; padding: 1rem; background-color: #fff3cd; border-radius: 8px;">
                    <h4>Report Summary</h4>
                    <p><strong>Ethiopian Year:</strong> <span id="exemptedReportYear"></span></p>
                    <p><strong>Quarter:</strong> <span id="exemptedReportQuarter"></span></p>
                    <p><strong>Generated:</strong> <span id="exemptedReportGenerated"></span></p>
                </div>
                <div class="exempted-service-table-container">
                    <h4 style="background-color: #e3f2fd; padding: 8px; margin: 0 0 1rem 0; border-radius: 4px;">Exempted Service Report</h4>
                    <table class="exempted-service-table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background-color: #ffd700;">
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">SERVICE</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: center;">NUMBER OF PATIENT</th>
                                <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Total Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style="background-color: #ffff00;">
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Exempted Service</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="totalExemptedPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="totalExemptedService" style="font-weight: bold; font-size: 1.1em;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>CBHI</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedCBHIPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedCBHITotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>ANC</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedANCPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedANCTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>DELIVERY</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedDELIVERYPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedDELIVERYTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>PNC&Neonatal</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedPNCNeonatalPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedPNCNeonatalTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Staff</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedSTAFFPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedSTAFFTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Ca Screening</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedCaScreeningPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedCaScreeningTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Family Planning</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedFamilyPlanningPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedFamilyPlanningTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;"><strong>Other</strong></td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">
                                    <span id="exemptedOtherPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">
                                    <span id="exemptedOtherTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    // Initialize Ethiopian year (2017 as default)
    let currentEthiopianYear = 2017;
    document.getElementById('ethiopianExemptedServiceYear').textContent = currentEthiopianYear;
    
    // Set up year navigation
    document.getElementById('decreaseExemptedServiceYear').addEventListener('click', () => {
        currentEthiopianYear--;
        document.getElementById('ethiopianExemptedServiceYear').textContent = currentEthiopianYear;
        updateExemptedServiceQuarterOptions(currentEthiopianYear);
    });
    
    document.getElementById('increaseExemptedServiceYear').addEventListener('click', () => {
        currentEthiopianYear++;
        document.getElementById('ethiopianExemptedServiceYear').textContent = currentEthiopianYear;
        updateExemptedServiceQuarterOptions(currentEthiopianYear);
    });
    
    // Set up generate report button
    document.getElementById('generateExemptedServiceReport').addEventListener('click', () => {
        const selectedQuarter = document.getElementById('hcfExemptedServicePeriod').value;
        if (!selectedQuarter) {
            showToast('Please select a quarter', 'error');
            return;
        }
        generateExemptedServiceReport(currentEthiopianYear, selectedQuarter);
    });
    
    // Initialize quarter options
    updateExemptedServiceQuarterOptions(currentEthiopianYear);
}

function updateExemptedServiceQuarterOptions(ethiopianYear) {
    const quarterSelect = document.getElementById('hcfExemptedServicePeriod');
    quarterSelect.innerHTML = '<option value="">Select Quarter</option>';
    
    const quarters = [
        { value: 'Quarter 1', label: `Quarter 1 (Hamle ${ethiopianYear} - Meskerem ${ethiopianYear + 1})` },
        { value: 'Quarter 2', label: `Quarter 2 (Tikmt ${ethiopianYear + 1} - Tahsas ${ethiopianYear + 1})` },
        { value: 'Quarter 3', label: `Quarter 3 (Tir ${ethiopianYear + 1} - Megabit ${ethiopianYear + 1})` },
        { value: 'Quarter 4', label: `Quarter 4 (Miyazia ${ethiopianYear + 1} - Sene ${ethiopianYear + 1})` }
    ];
    
    quarters.forEach(quarter => {
        const option = document.createElement('option');
        option.value = quarter.value;
        option.textContent = quarter.label;
        quarterSelect.appendChild(option);
    });
}

function showExemptedServiceSelection() {
    document.getElementById('exemptedServiceSelection').style.display = 'block';
    document.getElementById('exemptedServiceReport').style.display = 'none';
}

async function generateExemptedServiceReport(ethiopianYear, selectedQuarter) {
    document.getElementById('exemptedServiceSelection').style.display = 'none';
    document.getElementById('exemptedServiceReport').style.display = 'block';
    
    // Update report summary
    document.getElementById('exemptedReportYear').textContent = ethiopianYear;
    document.getElementById('exemptedReportQuarter').textContent = selectedQuarter;
    document.getElementById('exemptedReportGenerated').textContent = new Date().toLocaleString();
    
    try {
        // Fetch patient data from database for the specified period
        const startDate = getQuarterStartDate(ethiopianYear, selectedQuarter);
        const endDate = getQuarterEndDate(ethiopianYear, selectedQuarter);
        
        const response = await fetch(`/api/patient_data?startDate=${startDate}&endDate=${endDate}`);
        let patientData = [];
        if (response.ok) {
            patientData = await response.json();
        } else {
            console.warn('Patient data API returned:', response.status, response.statusText);
            showToast('Warning: Could not fetch patient data, using default values', 'warning');
        }
        
        // Calculate exempted service totals from patient data
        const exemptedTotals = calculateExemptedServiceTotals(patientData);
        
        // Update the display with actual data
        // Patient counts
        document.getElementById('exemptedCBHIPatients').textContent = exemptedTotals.cbhi.count;
        document.getElementById('exemptedANCPatients').textContent = exemptedTotals.anc.count;
        document.getElementById('exemptedDELIVERYPatients').textContent = exemptedTotals.delivery.count;
        document.getElementById('exemptedPNCNeonatalPatients').textContent = exemptedTotals.pncNeonatal.count;
        document.getElementById('exemptedSTAFFPatients').textContent = exemptedTotals.staff.count;
        document.getElementById('exemptedCaScreeningPatients').textContent = exemptedTotals.caScreening.count;
        document.getElementById('exemptedFamilyPlanningPatients').textContent = exemptedTotals.familyPlanning.count;
        document.getElementById('exemptedOtherPatients').textContent = exemptedTotals.other.count;
        document.getElementById('totalExemptedPatients').textContent = exemptedTotals.total.count;
        
        // Amounts
        document.getElementById('exemptedCBHITotal').textContent = exemptedTotals.cbhi.amount.toFixed(2);
        document.getElementById('exemptedANCTotal').textContent = exemptedTotals.anc.amount.toFixed(2);
        document.getElementById('exemptedDELIVERYTotal').textContent = exemptedTotals.delivery.amount.toFixed(2);
        document.getElementById('exemptedPNCNeonatalTotal').textContent = exemptedTotals.pncNeonatal.amount.toFixed(2);
        document.getElementById('exemptedSTAFFTotal').textContent = exemptedTotals.staff.amount.toFixed(2);
        document.getElementById('exemptedCaScreeningTotal').textContent = exemptedTotals.caScreening.amount.toFixed(2);
        document.getElementById('exemptedFamilyPlanningTotal').textContent = exemptedTotals.familyPlanning.amount.toFixed(2);
        document.getElementById('exemptedOtherTotal').textContent = exemptedTotals.other.amount.toFixed(2);
        document.getElementById('totalExemptedService').textContent = exemptedTotals.total.amount.toFixed(2);
        
        showToast(`Exempted Service Report generated for Ethiopian Year ${ethiopianYear}, ${selectedQuarter}`, 'success');
        
    } catch (error) {
        console.error('Error generating Exempted Service Report:', error);
        showToast('Error generating report. Please try again.', 'error');
        
        // Set default values if data fetch fails
        // Patient counts
        document.getElementById('exemptedCBHIPatients').textContent = '0';
        document.getElementById('exemptedANCPatients').textContent = '0';
        document.getElementById('exemptedDELIVERYPatients').textContent = '0';
        document.getElementById('exemptedPNCNeonatalPatients').textContent = '0';
        document.getElementById('exemptedSTAFFPatients').textContent = '0';
        document.getElementById('exemptedCaScreeningPatients').textContent = '0';
        document.getElementById('exemptedFamilyPlanningPatients').textContent = '0';
        document.getElementById('exemptedOtherPatients').textContent = '0';
        document.getElementById('totalExemptedPatients').textContent = '0';
        
        // Amounts
        document.getElementById('exemptedCBHITotal').textContent = '0.00';
        document.getElementById('exemptedANCTotal').textContent = '0.00';
        document.getElementById('exemptedDELIVERYTotal').textContent = '0.00';
        document.getElementById('exemptedPNCNeonatalTotal').textContent = '0.00';
        document.getElementById('exemptedSTAFFTotal').textContent = '0.00';
        document.getElementById('exemptedCaScreeningTotal').textContent = '0.00';
        document.getElementById('exemptedFamilyPlanningTotal').textContent = '0.00';
        document.getElementById('exemptedOtherTotal').textContent = '0.00';
        document.getElementById('totalExemptedService').textContent = '0.00';
    }
}

function calculateExemptedServiceTotals(patientData) {
    const totals = {
        cbhi: { count: 0, amount: 0 },
        anc: { count: 0, amount: 0 },
        delivery: { count: 0, amount: 0 },
        pncNeonatal: { count: 0, amount: 0 },
        staff: { count: 0, amount: 0 },
        caScreening: { count: 0, amount: 0 },
        familyPlanning: { count: 0, amount: 0 },
        other: { count: 0, amount: 0 },
        total: { count: 0, amount: 0 }
    };
    
    patientData.forEach(patient => {
        const total = parseFloat(patient.total) || 0;
        
        switch (patient.patient_category) {
            case 'CBHI_User':
                totals.cbhi.count++;
                totals.cbhi.amount += total;
                break;
            case 'ANC':
                totals.anc.count++;
                totals.anc.amount += total;
                break;
            case 'DELIVER':
                totals.delivery.count++;
                totals.delivery.amount += total;
                break;
            case 'PNC':
            case 'Neonatal':
                totals.pncNeonatal.count++;
                totals.pncNeonatal.amount += total;
                break;
            case 'Staff':
                totals.staff.count++;
                totals.staff.amount += total;
                break;
            case 'Ca Screening':
                totals.caScreening.count++;
                totals.caScreening.amount += total;
                break;
            case 'Family Planning':
                totals.familyPlanning.count++;
                totals.familyPlanning.amount += total;
                break;
            default:
                totals.other.count++;
                totals.other.amount += total;
                break;
        }
    });
    
    // Calculate totals
    totals.total.count = totals.cbhi.count + totals.anc.count + totals.delivery.count + totals.pncNeonatal.count + 
                        totals.staff.count + totals.caScreening.count + totals.familyPlanning.count + totals.other.count;
    totals.total.amount = totals.cbhi.amount + totals.anc.amount + totals.delivery.amount + totals.pncNeonatal.amount + 
                         totals.staff.amount + totals.caScreening.amount + totals.familyPlanning.amount + totals.other.amount;
    
    return totals;
}

function getQuarterStartDate(ethiopianYear, quarter) {
    const quarterMap = {
        'Quarter 1': `${ethiopianYear}-07-01`, // Hamle
        'Quarter 2': `${ethiopianYear + 1}-10-01`, // Tikmt
        'Quarter 3': `${ethiopianYear + 1}-01-01`, // Tir
        'Quarter 4': `${ethiopianYear + 1}-04-01`  // Miyazia
    };
    return quarterMap[quarter] || `${ethiopianYear}-01-01`;
}

function getQuarterEndDate(ethiopianYear, quarter) {
    const quarterMap = {
        'Quarter 1': `${ethiopianYear + 1}-09-30`, // Meskerem
        'Quarter 2': `${ethiopianYear + 1}-12-30`, // Tahsas
        'Quarter 3': `${ethiopianYear + 1}-03-30`, // Megabit
        'Quarter 4': `${ethiopianYear + 1}-06-30`  // Sene
    };
    return quarterMap[quarter] || `${ethiopianYear}-12-31`;
}

// --- HCF Credit Service Report Section ---
function showHCFCreditService() {
    console.log('showHCFCreditService function called');
    const hcfContent = document.getElementById('hcfContent');
    if (!hcfContent) {
        console.error('hcfContent element not found');
        return;
    }
    hcfContent.innerHTML = `
        <div class="hcf-credit-service-section" style="padding-bottom: 2rem;">
            <h3>HCF Credit Service Report</h3>
            <div class="credit-service-selection" id="creditServiceSelection" style="margin-bottom: 2rem;">
                <div class="selection-container" style="display: flex; gap: 2rem; align-items: center; justify-content: center; padding: 2rem; background-color: #f8f9fa; border-radius: 8px;">
                    <div class="year-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Ethiopian Year:</label>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <button id="decreaseCreditServiceYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">◀</button>
                            <span id="ethiopianCreditServiceYear" style="padding: 8px 16px; background: white; border: 1px solid #ddd; border-radius: 4px; min-width: 80px; text-align: center; font-weight: bold;">2017</span>
                            <button id="increaseCreditServiceYear" style="padding: 8px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">▶</button>
                        </div>
                    </div>
                    <div class="quarter-selection">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: bold;">Select Quarter:</label>
                        <select id="hcfCreditServicePeriod" style="padding: 8px 16px; border: 1px solid #ddd; border-radius: 4px; min-width: 300px;">
                            <option value="">Select Quarter</option>
                            <option value="Quarter 1">Quarter 1 (Hamle 2017 - Meskerem 2018)</option>
                            <option value="Quarter 2">Quarter 2 (Tikmt 2018 - Tahsas 2018)</option>
                            <option value="Quarter 3">Quarter 3 (Tir - Megabit)</option>
                            <option value="Quarter 4">Quarter 4 (Miyazia 2018 - Sene 2018)</option>
                        </select>
                    </div>
                    <div class="selection-actions">
                        <button id="generateCreditServiceReport" class="btn btn-primary" style="padding: 10px 20px; margin-top: 1.5rem;">Generate Credit Service Report</button>
                    </div>
                </div>
            </div>
            <div class="credit-service-report" id="creditServiceReport" style="display: none;">
                <div class="report-controls" style="margin-bottom: 1rem;">
                    <button id="hcfCreditServiceBackBtn" class="btn btn-secondary" onclick="showCreditServiceSelection()" style="margin-right:8px;">Back to Selection</button>
                    <button id="hcfCreditServiceExportBtn" class="btn btn-success">Export Report</button>
                </div>
                <div class="report-summary" style="margin-bottom: 2rem; padding: 1rem; background-color: #d4edda; border-radius: 8px;">
                    <h4>Report Summary</h4>
                    <p><strong>Ethiopian Year:</strong> <span id="creditReportYear"></span></p>
                    <p><strong>Quarter:</strong> <span id="creditReportQuarter"></span></p>
                </div>
                <div class="credit-service-table-container">
                    <h4 style="background-color: #6c757d; color: white; padding: 8px; margin: 0 0 1rem 0; border-radius: 4px; text-align: center;">Credit Service</h4>
                    <table class="credit-service-table" style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr>
                                <th style="border: 1px solid #000; padding: 8px; text-align: left; background-color: #6c757d; color: white;">Service Type</th>
                                <th style="border: 1px solid #000; padding: 8px; text-align: center; background-color: #ffa500; color: black;">NUMBER OF PATIENT</th>
                                <th style="border: 1px solid #000; padding: 8px; text-align: right; background-color: #ffa500; color: black;">Total Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Military</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditMilitaryPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditMilitaryTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Soldier</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditSoldierPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditSoldierTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Tele Workers</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditTeleWorkersPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditTeleWorkersTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Justice Workers</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditJusticeWorkersPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditJusticeWorkersTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Aparent Student</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditAparentStudentPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditAparentStudentTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Car Accident</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditCarAccidentPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditCarAccidentTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Electricity Workers</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditElectricityWorkersPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditElectricityWorkersTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Prisoner</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditPrisonerPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditPrisonerTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Other</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="creditOtherPatients" style="font-weight: bold;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="creditOtherTotal" style="font-weight: bold;">0.00</span>
                                </td>
                            </tr>
                            <tr style="background-color: #f8f9fa;">
                                <td style="border: 1px solid #000; padding: 8px;"><strong>Total</strong></td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: center;">
                                    <span id="totalCreditPatients" style="font-weight: bold; font-size: 1.1em;">0</span>
                                </td>
                                <td style="border: 1px solid #000; padding: 8px; text-align: right;">
                                    <span id="totalCreditAmount" style="font-weight: bold; font-size: 1.1em;">0.00</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    // Initialize Ethiopian year (2017 as default)
    let currentEthiopianYear = 2017;
    document.getElementById('ethiopianCreditServiceYear').textContent = currentEthiopianYear;
    
    // Set up year navigation
    document.getElementById('decreaseCreditServiceYear').addEventListener('click', () => {
        currentEthiopianYear--;
        document.getElementById('ethiopianCreditServiceYear').textContent = currentEthiopianYear;
        updateCreditServiceQuarterOptions(currentEthiopianYear);
    });
    
    document.getElementById('increaseCreditServiceYear').addEventListener('click', () => {
        currentEthiopianYear++;
        document.getElementById('ethiopianCreditServiceYear').textContent = currentEthiopianYear;
        updateCreditServiceQuarterOptions(currentEthiopianYear);
    });
    
    // Set up generate report button
    document.getElementById('generateCreditServiceReport').addEventListener('click', () => {
        const selectedQuarter = document.getElementById('hcfCreditServicePeriod').value;
        if (!selectedQuarter) {
            showToast('Please select a quarter', 'error');
            return;
        }
        generateCreditServiceReport(currentEthiopianYear, selectedQuarter);
    });
    
    // Initialize quarter options
    updateCreditServiceQuarterOptions(currentEthiopianYear);
}

function updateCreditServiceQuarterOptions(ethiopianYear) {
    const quarterSelect = document.getElementById('hcfCreditServicePeriod');
    quarterSelect.innerHTML = '<option value="">Select Quarter</option>';
    
    const quarters = [
        { value: 'Quarter 1', label: `Quarter 1 (Hamle ${ethiopianYear} - Meskerem ${ethiopianYear + 1})` },
        { value: 'Quarter 2', label: `Quarter 2 (Tikmt ${ethiopianYear + 1} - Tahsas ${ethiopianYear + 1})` },
        { value: 'Quarter 3', label: `Quarter 3 (Tir ${ethiopianYear + 1} - Megabit ${ethiopianYear + 1})` },
        { value: 'Quarter 4', label: `Quarter 4 (Miyazia ${ethiopianYear + 1} - Sene ${ethiopianYear + 1})` }
    ];
    
    quarters.forEach(quarter => {
        const option = document.createElement('option');
        option.value = quarter.value;
        option.textContent = quarter.label;
        quarterSelect.appendChild(option);
    });
}

function showCreditServiceSelection() {
    document.getElementById('creditServiceSelection').style.display = 'block';
    document.getElementById('creditServiceReport').style.display = 'none';
}

async function generateCreditServiceReport(ethiopianYear, selectedQuarter) {
    document.getElementById('creditServiceSelection').style.display = 'none';
    document.getElementById('creditServiceReport').style.display = 'block';
    
    // Update report summary
    document.getElementById('creditReportYear').textContent = ethiopianYear;
    document.getElementById('creditReportQuarter').textContent = selectedQuarter;
    
    try {
        // Fetch patient data from database for the specified period
        const startDate = getQuarterStartDate(ethiopianYear, selectedQuarter);
        const endDate = getQuarterEndDate(ethiopianYear, selectedQuarter);
        
        const response = await fetch(`/api/patient_data?startDate=${startDate}&endDate=${endDate}`);
        let patientData = [];
        if (response.ok) {
            patientData = await response.json();
        } else {
            console.warn('Patient data API returned:', response.status, response.statusText);
            showToast('Warning: Could not fetch patient data, using default values', 'warning');
        }
        
        // Calculate credit service totals from patient data
        const creditTotals = calculateCreditServiceTotals(patientData);
        
        // Update the display with actual data
        // Patient counts
        document.getElementById('creditMilitaryPatients').textContent = creditTotals.military.count;
        document.getElementById('creditSoldierPatients').textContent = creditTotals.soldier.count;
        document.getElementById('creditTeleWorkersPatients').textContent = creditTotals.teleWorkers.count;
        document.getElementById('creditJusticeWorkersPatients').textContent = creditTotals.justiceWorkers.count;
        document.getElementById('creditAparentStudentPatients').textContent = creditTotals.aparentStudent.count;
        document.getElementById('creditCarAccidentPatients').textContent = creditTotals.carAccident.count;
        document.getElementById('creditElectricityWorkersPatients').textContent = creditTotals.electricityWorkers.count;
        document.getElementById('creditPrisonerPatients').textContent = creditTotals.prisoner.count;
        document.getElementById('creditOtherPatients').textContent = creditTotals.other.count;
        document.getElementById('totalCreditPatients').textContent = creditTotals.total.count;
        
        // Amounts
        document.getElementById('creditMilitaryTotal').textContent = creditTotals.military.amount.toFixed(2);
        document.getElementById('creditSoldierTotal').textContent = creditTotals.soldier.amount.toFixed(2);
        document.getElementById('creditTeleWorkersTotal').textContent = creditTotals.teleWorkers.amount.toFixed(2);
        document.getElementById('creditJusticeWorkersTotal').textContent = creditTotals.justiceWorkers.amount.toFixed(2);
        document.getElementById('creditAparentStudentTotal').textContent = creditTotals.aparentStudent.amount.toFixed(2);
        document.getElementById('creditCarAccidentTotal').textContent = creditTotals.carAccident.amount.toFixed(2);
        document.getElementById('creditElectricityWorkersTotal').textContent = creditTotals.electricityWorkers.amount.toFixed(2);
        document.getElementById('creditPrisonerTotal').textContent = creditTotals.prisoner.amount.toFixed(2);
        document.getElementById('creditOtherTotal').textContent = creditTotals.other.amount.toFixed(2);
        document.getElementById('totalCreditAmount').textContent = creditTotals.total.amount.toFixed(2);
        
        showToast(`Credit Service Report generated for Ethiopian Year ${ethiopianYear}, ${selectedQuarter}`, 'success');
        
    } catch (error) {
        console.error('Error generating Credit Service Report:', error);
        showToast('Error generating report. Please try again.', 'error');
        
        // Set default values if data fetch fails
        // Patient counts
        document.getElementById('creditMilitaryPatients').textContent = '0';
        document.getElementById('creditSoldierPatients').textContent = '0';
        document.getElementById('creditTeleWorkersPatients').textContent = '0';
        document.getElementById('creditJusticeWorkersPatients').textContent = '0';
        document.getElementById('creditAparentStudentPatients').textContent = '0';
        document.getElementById('creditCarAccidentPatients').textContent = '0';
        document.getElementById('creditElectricityWorkersPatients').textContent = '0';
        document.getElementById('creditPrisonerPatients').textContent = '0';
        document.getElementById('creditOtherPatients').textContent = '0';
        document.getElementById('totalCreditPatients').textContent = '0';
        
        // Amounts
        document.getElementById('creditMilitaryTotal').textContent = '0.00';
        document.getElementById('creditSoldierTotal').textContent = '0.00';
        document.getElementById('creditTeleWorkersTotal').textContent = '0.00';
        document.getElementById('creditJusticeWorkersTotal').textContent = '0.00';
        document.getElementById('creditAparentStudentTotal').textContent = '0.00';
        document.getElementById('creditCarAccidentTotal').textContent = '0.00';
        document.getElementById('creditElectricityWorkersTotal').textContent = '0.00';
        document.getElementById('creditPrisonerTotal').textContent = '0.00';
        document.getElementById('creditOtherTotal').textContent = '0.00';
        document.getElementById('totalCreditAmount').textContent = '0.00';
    }
}

function calculateCreditServiceTotals(patientData) {
    const totals = {
        military: { count: 0, amount: 0 },
        soldier: { count: 0, amount: 0 },
        teleWorkers: { count: 0, amount: 0 },
        justiceWorkers: { count: 0, amount: 0 },
        aparentStudent: { count: 0, amount: 0 },
        carAccident: { count: 0, amount: 0 },
        electricityWorkers: { count: 0, amount: 0 },
        prisoner: { count: 0, amount: 0 },
        other: { count: 0, amount: 0 },
        total: { count: 0, amount: 0 }
    };
    
    patientData.forEach(patient => {
        const total = parseFloat(patient.total) || 0;
        
        switch (patient.patient_category) {
            case 'Military':
                totals.military.count++;
                totals.military.amount += total;
                break;
            case 'Soldier':
                totals.soldier.count++;
                totals.soldier.amount += total;
                break;
            case 'Tele Workers':
                totals.teleWorkers.count++;
                totals.teleWorkers.amount += total;
                break;
            case 'Justice Workers':
                totals.justiceWorkers.count++;
                totals.justiceWorkers.amount += total;
                break;
            case 'Aparrent_Student':
                totals.aparentStudent.count++;
                totals.aparentStudent.amount += total;
                break;
            case 'Car Accident':
                totals.carAccident.count++;
                totals.carAccident.amount += total;
                break;
            case 'Electricity Workers':
                totals.electricityWorkers.count++;
                totals.electricityWorkers.amount += total;
                break;
            case 'Prisoner':
                totals.prisoner.count++;
                totals.prisoner.amount += total;
                break;
            default:
                totals.other.count++;
                totals.other.amount += total;
                break;
        }
    });
    
    // Calculate totals
    totals.total.count = totals.military.count + totals.soldier.count + totals.teleWorkers.count + totals.justiceWorkers.count + 
                        totals.aparentStudent.count + totals.carAccident.count + totals.electricityWorkers.count + totals.prisoner.count + totals.other.count;
    totals.total.amount = totals.military.amount + totals.soldier.amount + totals.teleWorkers.amount + totals.justiceWorkers.amount + 
                         totals.aparentStudent.amount + totals.carAccident.amount + totals.electricityWorkers.amount + totals.prisoner.amount + totals.other.amount;
    
    return totals;
}