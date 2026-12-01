const http = require("http");

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method === "GET" && req.url === "/") {
        res.writeHead(200);
        return res.end(JSON.stringify({
            status: "online",
            message: "World Numbers Server is running"
        }));
    }

    if (req.method === "POST" && req.url === "/webhook") {
        let body = "";

        req.on("data", chunk => {
            body += chunk;

            if (body.length > 1024 * 1024) {
                req.destroy();
            }
        });

        req.on("end", () => {
            try {
                const data = JSON.parse(body);

                console.log("New webhook received");
                console.log("Received fields:", Object.keys(data));

                res.writeHead(200);
                res.end(JSON.stringify({
                    success: true,
                    message: "Webhook received"
                }));
            } catch (error) {
                res.writeHead(400);
                res.end(JSON.stringify({
                    success: false,
                    message: "Invalid JSON"
                }));
            }
        });

        return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});
