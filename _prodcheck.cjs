const BASE = "http://localhost:3100";

async function main() {
  const login = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@rently.app",
      password: "rently-admin-2026",
    }),
  });
  const body = await login.json();
  console.log("login", login.status, body.user?.email ?? body);

  const cookie = `rently_session=${body.token}`;
  const routes = ["/", "/properties", "/tenants", "/leases", "/payments"];

  for (const route of routes) {
    const response = await fetch(BASE + route, {
      headers: { cookie },
      redirect: "manual",
    });
    const html = await response.text();
    const error = html.includes("An error occurred in the Server Components render");
    console.log(
      route,
      "status=" + response.status,
      "error=" + error,
      "title=" + (html.match(/<title>(.*?)<\/title>/)?.[1] ?? "-"),
      "digest=" + (html.match(/digest[^,}]*/)?.[0] ?? "-"),
    );
    if (error) console.log(html.slice(0, 400));
  }

  const loginNoCookie = await fetch(BASE + "/login", { redirect: "manual" });
  console.log("/login anonymous", loginNoCookie.status);

  const loginWithCookie = await fetch(BASE + "/login", {
    headers: { cookie },
    redirect: "manual",
  });
  console.log(
    "/login authenticated",
    loginWithCookie.status,
    loginWithCookie.headers.get("location"),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
