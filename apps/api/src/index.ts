import { createApp } from "./app";
import { startDigestScheduler } from "./notifications";

const port = Number(process.env.PORT ?? 5000);
createApp().listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
startDigestScheduler();
