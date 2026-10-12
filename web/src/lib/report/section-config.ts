export const MGMT_NUMERIC = [
  ["batteryLevelRaw", "Battery Level (%)", { min: 0, max: 100 }],
  ["wifiCurrentRaw", "WiFi Usage (MB)", { min: 0 }],
  ["wifiPrevRaw", "WiFi Usage (MB) P-1", { min: 0 }],
  ["gsmCurrentRaw", "GSM Usage (MB)", { min: 0 }],
  ["gsmPrevRaw", "GSM Usage (MB) P-1", { min: 0 }],
] as const;
export const MGMT_COMPARATORS = [
  ["wifiComparisonRaw", "Compiring Usage WiFi"],
  ["gsmComparisonRaw", "Compiring Usage GSM"],
] as const;
export const NUMERIC_RE_UI = /^(\d+(\.\d+)?|\.\d+)?$/;

export const QUOTA_OPTIONS = [
  { value: "", label: "—" },
  { value: "<", label: "< 80%" },
  { value: ">", label: "> 80%" },
  { value: "O", label: "O / OK" },
  { value: "N", label: "N / NOK" },
] as const;

export const PARAMS = [
  ["OS", "Operating System"], ["APP", "Application"], ["CAMERA", "Camera"], ["LCD", "LCD"],
  ["NETWORK", "Network"], ["CHARGE", "Charge"], ["MODULATION", "Modulation Check"],
] as const;

export const EVIDENCE_SLOTS = [
  { type: "BATTERY", label: "BATTERY" },
  { type: "WLAN", label: "WLAN DATA USAGE" },
  { type: "GSM", label: "GSM DATA USAGE" },
] as const;
