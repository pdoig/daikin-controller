// Netlify serverless function — proxies requests to Sensibo API
// This runs on Netlify's servers so CORS is not an issue

const SENSIBO_BASE = "https://home.sensibo.com/api/v2";

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Content-Type": "application/json",
  };

  // Handle preflight
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  const { path, apiKey, body: reqBody, method } = JSON.parse(event.body || "{}");

  if (!apiKey || !path) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing apiKey or path" }) };
  }

  const separator = path.includes("?") ? "&" : "?";
  const url = `${SENSIBO_BASE}${path}${separator}apiKey=${encodeURIComponent(apiKey)}`;

  try {
    const fetchOptions = {
      method: method || "GET",
      headers: { "Content-Type": "application/json" },
    };
    if (reqBody) fetchOptions.body = JSON.stringify(reqBody);

    const response = await fetch(url, fetchOptions);
    const data = await response.json();

    return {
      statusCode: response.status,
      headers,
      body: JSON.stringify(data),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
