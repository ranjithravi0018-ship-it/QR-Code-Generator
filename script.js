// ===== DOM Elements =====
const generateBtn = document.getElementById("generateBtn");
const copyBtn = document.getElementById("copyBtn");
const downloadPngBtn = document.getElementById("downloadPngBtn");
const downloadSvgBtn = document.getElementById("downloadSvgBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const textInput = document.getElementById("text");
const sizeInput = document.getElementById("size");
const sizeValue = document.getElementById("sizeValue");
const colorInput = document.getElementById("qrColor");
const bgColorInput = document.getElementById("bgColor");
const errorCorrectionInput = document.getElementById("errorCorrection");
const qrCanvas = document.getElementById("qrCanvas");
const qrLoading = document.getElementById("qrLoading");
const themeSwitch = document.getElementById("themeSwitch");
const presetButtons = document.querySelectorAll(".preset-btn");
const presetFields = document.getElementById("presetFields");
const historyContent = document.getElementById("historyContent");
const historyCount = document.getElementById("historyCount");
const toast = document.getElementById("toast");

// ===== State =====
let currentQR = null;
let currentPreset = "text";
let qrHistory = [];

// ===== Initialize QRious =====
let qr = new QRious({
    element: qrCanvas,
    size: 200,
    value: "",
    level: "M"
});

// ===== Preset Formats =====
const presetFormats = {
    text: {
        fields: [],
        generate: (data) => data.input || ""
    },
    url: {
        fields: ["URL"],
        generate: (data) => data.input || "https://example.com"
    },
    email: {
        fields: ["Email", "Subject", "Body"],
        generate: (data) => {
            const email = data.email || "user@example.com";
            const subject = data.subject || "";
            const body = data.body || "";
            return `mailto:${email}${subject ? "?subject=" + encodeURIComponent(subject) : ""}${body ? (subject ? "&" : "?") + "body=" + encodeURIComponent(body) : ""}`;
        }
    },
    instagram: {
        fields: [],
        generate: (data) => {
            const username = (data.input || "").replace(/[@\s]/g, "");
            if (!username) return "";
            return `https://instagram.com/${username}/`;
        }
    },
    wifi: {
        fields: ["SSID", "Password", "Security"],
        generate: (data) => {
            const ssid = data.ssid || "Network";
            const password = data.password || "";
            const security = data.security || "WPA";
            return `WIFI:T:${security};S:${ssid};P:${password};;`;
        }
    },
    vcard: {
        fields: ["Name", "Phone", "Email"],
        generate: (data) => {
            const name = data.name || "John Doe";
            const phone = data.phone || "";
            const email = data.email || "";
            return `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\n${phone ? "TEL:" + phone + "\n" : ""}${email ? "EMAIL:" + email + "\n" : ""}END:VCARD`;
        }
    }
};

// ===== Load Settings & History =====
function loadSettings() {
    const theme = localStorage.getItem("theme") || "dark";
    if (theme === "light") {
        document.body.classList.add("light");
        themeSwitch.checked = true;
    }

    const savedSize = localStorage.getItem("qrSize");
    if (savedSize) sizeInput.value = savedSize;

    const savedColor = localStorage.getItem("qrColor");
    if (savedColor) colorInput.value = savedColor;

    const savedBgColor = localStorage.getItem("bgColor");
    if (savedBgColor) bgColorInput.value = savedBgColor;

    qrHistory = JSON.parse(localStorage.getItem("qrHistory")) || [];
    updateHistoryDisplay();
}

// ===== Save Settings =====
function saveSettings() {
    localStorage.setItem("qrSize", sizeInput.value);
    localStorage.setItem("qrColor", colorInput.value);
    localStorage.setItem("bgColor", bgColorInput.value);
}

// ===== Update Preset Fields =====
function updatePresetFields() {
    presetFields.innerHTML = "";
    const fields = presetFormats[currentPreset].fields;

    if (fields.length > 0) {
        fields.forEach((field, index) => {
            const input = document.createElement("input");
            input.type = "text";
            input.placeholder = field;
            input.dataset.field = field.toLowerCase();
            // Don't auto-generate on input - only when Generate button is clicked
            presetFields.appendChild(input);
        });
        presetFields.classList.add("active");
    } else {
        presetFields.classList.remove("active");
    }
}

// ===== Collect Input Data =====
function getInputData() {
    const data = { input: textInput.value.trim() };
    document.querySelectorAll(".preset-fields input").forEach(input => {
        data[input.dataset.field] = input.value;
    });
    return data;
}

// ===== Generate QR Code =====
async function generateQR() {
    const inputData = getInputData();
    const text = presetFormats[currentPreset].generate(inputData);

    if (!text || text === "") {
        showToast("Please enter valid data", "warning");
        copyBtn.disabled = true;
        return;
    }

    qrLoading.classList.add("show");

    try {
        qr.set({
            value: text,
            size: parseInt(sizeInput.value),
            foreground: colorInput.value,
            background: bgColorInput.value,
            level: errorCorrectionInput.value
        });

        currentQR = text;
        copyBtn.disabled = false;

        // Add to history
        setTimeout(() => addToHistory(inputData), 300);
    } catch (error) {
        showToast("Error generating QR code", "error");
        console.error(error);
    } finally {
        qrLoading.classList.remove("show");
    }
}

// ===== Add to History =====
function addToHistory(inputData) {
    const historyItem = {
        id: Date.now(),
        text: presetFormats[currentPreset].generate(inputData),
        displayText: inputData.input || Object.values(inputData).filter(v => v).join(" - "),
        preset: currentPreset,
        timestamp: new Date().toLocaleTimeString()
    };

    qrHistory.unshift(historyItem);
    if (qrHistory.length > 20) qrHistory.pop();

    localStorage.setItem("qrHistory", JSON.stringify(qrHistory));
    updateHistoryDisplay();
}

// ===== Update History Display =====
function updateHistoryDisplay() {
    historyCount.textContent = qrHistory.length;

    if (qrHistory.length === 0) {
        historyContent.innerHTML = '<div class="empty-history">No history yet. Generate a QR code to get started!</div>';
        return;
    }

    historyContent.innerHTML = qrHistory.map(item => `
        <div class="history-item">
            <canvas class="history-qr" data-value="${escapeHtml(item.text)}"></canvas>
            <div class="history-text" title="${escapeHtml(item.displayText)}">${escapeHtml(item.displayText.substring(0, 30))}</div>
            <button class="history-delete" data-id="${item.id}" title="Delete">✕</button>
        </div>
    `).join("");

    // Render mini QR codes
    document.querySelectorAll(".history-qr").forEach(canvas => {
        const value = canvas.dataset.value;
        new QRious({
            element: canvas,
            size: 40,
            value: value
        });

        canvas.style.cursor = "pointer";
        canvas.addEventListener("click", () => loadFromHistory(value));
    });

    // Delete buttons
    document.querySelectorAll(".history-delete").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const id = btn.dataset.id;
            qrHistory = qrHistory.filter(item => item.id != id);
            localStorage.setItem("qrHistory", JSON.stringify(qrHistory));
            updateHistoryDisplay();
            showToast("Removed from history", "success");
        });
    });
}

// ===== Load from History =====
function loadFromHistory(value) {
    textInput.value = value;
    generateQR();
}

// ===== Copy to Clipboard =====
async function copyToClipboard() {
    try {
        const canvas = qrCanvas;
        canvas.toBlob(blob => {
            navigator.clipboard.write([
                new ClipboardItem({ "image/png": blob })
            ]).then(() => {
                showToast("✓ Copied to clipboard!", "success");
            }).catch(() => {
                showToast("Failed to copy image", "error");
            });
        });
    } catch (error) {
        showToast("Error copying to clipboard", "error");
        console.error(error);
    }
}

// ===== Download Functions =====
function downloadQRasPNG() {
    const link = document.createElement("a");
    link.download = `qr_code_${Date.now()}.png`;
    link.href = qrCanvas.toDataURL("image/png");
    link.click();
    showToast("✓ PNG downloaded!", "success");
}

function downloadQRasSVG() {
    const QRCode = window.QRCodeStyling || QRious;
    
    const qrCode = new QRCodeStyling({
        width: parseInt(sizeInput.value),
        height: parseInt(sizeInput.value),
        data: currentQR,
        image: "none",
        margin: 0,
        qrOptions: {
            typeNumber: 0,
            mode: "Byte",
            errorCorrectionLevel: errorCorrectionInput.value
        },
        imageOptions: {
            hideBackgroundDots: true,
            imageSize: 0.4,
            margin: 0
        },
        dotsOptions: {
            color: colorInput.value,
            type: "square"
        },
        backgroundOptions: {
            color: bgColorInput.value
        }
    });

    qrCode.download({ extension: "svg", name: `qr_code_${Date.now()}` });
    showToast("✓ SVG downloaded!", "success");
}

// ===== Theme Toggle =====
themeSwitch.addEventListener("change", () => {
    document.body.classList.toggle("light");
    const theme = document.body.classList.contains("light") ? "light" : "dark";
    localStorage.setItem("theme", theme);
});

// ===== Preset Selection =====
presetButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        presetButtons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentPreset = btn.dataset.preset;
        updatePresetFields();
        textInput.placeholder = `Enter ${currentPreset}...`;
        textInput.value = "";
        presetFields.querySelectorAll("input").forEach(input => input.value = "");
    });
});

// ===== Event Listeners =====
generateBtn.addEventListener("click", generateQR);
copyBtn.addEventListener("click", copyToClipboard);
downloadPngBtn.addEventListener("click", downloadQRasPNG);
downloadSvgBtn.addEventListener("click", downloadQRasSVG);
clearHistoryBtn.addEventListener("click", () => {
    if (qrHistory.length === 0) {
        showToast("History is already empty", "warning");
        return;
    }
    if (confirm("Clear all history?")) {
        qrHistory = [];
        localStorage.setItem("qrHistory", JSON.stringify(qrHistory));
        updateHistoryDisplay();
        showToast("✓ History cleared!", "success");
    }
});

// ===== Input Events =====
textInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") generateQR();
});

presetFields.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") generateQR();
});

sizeInput.addEventListener("input", () => {
    sizeValue.textContent = sizeInput.value;
    if (currentQR) generateQR();
    saveSettings();
});

colorInput.addEventListener("input", () => {
    if (currentQR) generateQR();
    saveSettings();
});

bgColorInput.addEventListener("input", () => {
    if (currentQR) generateQR();
    saveSettings();
});

errorCorrectionInput.addEventListener("change", () => {
    if (currentQR) generateQR();
});

// ===== Keyboard Shortcuts =====
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
            case "Enter":
                generateQR();
                break;
            case "c":
                e.preventDefault();
                if (!copyBtn.disabled) copyToClipboard();
                break;
            case "s":
                e.preventDefault();
                downloadQRasPNG();
                break;
            case "k":
                e.preventDefault();
                themeSwitch.click();
                break;
            case "h":
                e.preventDefault();
                if (qrHistory.length > 0) {
                    if (confirm("Clear all history?")) {
                        qrHistory = [];
                        localStorage.setItem("qrHistory", JSON.stringify(qrHistory));
                        updateHistoryDisplay();
                        showToast("✓ History cleared!", "success");
                    }
                }
                break;
        }
    }
});

// ===== Toast Notification =====
function showToast(message, type = "info") {
    toast.textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

// ===== Helper Functions =====
function escapeHtml(text) {
    const map = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// ===== Initialize =====
loadSettings();
updatePresetFields();

// Show initial toast
showToast("Ready! Enter text or select a preset to generate QR codes", "info");