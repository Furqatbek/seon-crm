// Inside the container "localhost" is the container itself, but the browser
// and the server must use one and the same Supabase address (the sign-in
// cookie is named after it). So the address stays http://localhost:54321 and
// this forwards that port to the Supabase stack running on the host.
import net from "node:net";

const port = Number(process.env.SUPABASE_LOCAL_PORT ?? 54321);
const host = process.env.SUPABASE_HOST ?? "host.docker.internal";

net
  .createServer((client) => {
    const upstream = net.connect(port, host);
    client.pipe(upstream).pipe(client);
    const close = () => {
      client.destroy();
      upstream.destroy();
    };
    client.on("error", close);
    upstream.on("error", close);
  })
  .listen(port, "127.0.0.1");
