const http = require("http");
const https = require("https");
const url = require("url");

const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "";
const APP_SECRET = process.env.APP_SECRET || "";

let messages = [];

// إرسال JSON
function sendJSON(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*"
    });

    res.end(JSON.stringify(data));
}

// الاتصال بمزود OnlineSim
function getOnlineSimStats(country) {
    return new Promise((resolve, reject) => {

        const apiUrl =
            "https://onlinesim.io/api/getNumbersStats.php?country=" +
            encodeURIComponent(country) +
            "&lang=en";

        const request = https.get(apiUrl, response => {
            let body = "";

            response.on("data", chunk => {
                body += chunk;
            });

            response.on("end", () => {
                if (response.statusCode !== 200) {
                    return reject(
                        new Error("OnlineSim HTTP " + response.statusCode)
                    );
                }

                try {
                    resolve(JSON.parse(body));
                } catch {
                    reject(new Error("Invalid response from OnlineSim"));
                }
            });
        });

        request.setTimeout(15000, () => {
            request.destroy(new Error("OnlineSim timeout"));
        });

        request.on("error", reject);
    });
}

const server = http.createServer((req, res) => {

    const parsedUrl = url.parse(req.url, true);
    const path = parsedUrl.pathname;

    // السماح بطلبات OPTIONS
    if (req.method === "OPTIONS") {
        res.writeHead(204, {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization"
        });
        return res.end();
    }

    // الصفحة الرئيسية
    if (req.method === "GET" && path === "/") {
        return sendJSON(res, 200, {
            status: "online",
            message: "World Numbers Server is running"
        });
    }

    // فحص حالة الخادم
    if (req.method === "GET" && path === "/health") {
        return sendJSON(res, 200, {
            ok: true,
            service: "World Numbers API"
        });
    }

    // إحصائيات الأرقام
    if (req.method === "GET" &&
        path === "/api/numbers/stats") {

        const country = parsedUrl.query.country;

        if (!country) {
            return sendJSON(res, 400, {
                error: "Country is required"
            });
        }

        getOnlineSimStats(country)
            .then(data => {
                sendJSON(res, 200, {
                    success: true,
                    country: country,
                    data: data
                });
            })
            .catch(error => {
                sendJSON(res, 502, {
                    success: false,
                    error: "OnlineSim request failed",
                    message: error.message
                });
            });

        return;
    }

    // استقبال رسائل SMS
    if (req.method === "POST" &&
        WEBHOOK_SECRET &&
        path === "/receive/" + WEBHOOK_SECRET) {

        let body = "";

        req.on("data", chunk => {
            body += chunk;

            if (body.length > 65536) {
                req.destroy();
            }
        });

        req.on("end", () => {
            try {
                const data = JSON.parse(body);

                messages.unshift({
                    data: data,
                    receivedAt: new Date().toISOString()
                });

                messages = messages.slice(0, 50);

                sendJSON(res, 200, {
                    success: true,
                    message: "SMS received"
                });

            } catch {
                sendJSON(res, 400, {
                    error: "Invalid JSON"
                });
            }
        });

        return;
    }

    // عرض الرسائل
    if (req.method === "GET" && path === "/messages") {

        if (!APP_SECRET ||
            req.headers.authorization !== "Bearer " + APP_SECRET) {

            return sendJSON(res, 401, {
                error: "Unauthorized"
            });
        }

        return sendJSON(res, 200, messages);
    }

    // المسار غير موجود
    return sendJSON(res, 404, {
        error: "Not found"
    });

});

// تشغيل الخادم
server.listen(PORT, "0.0.0.0", () => {
    console.log(
        "World Numbers Server is running on port " + PORT
    );
});
