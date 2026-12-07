import { HOST, resolvePort } from './config.js';
import { startServer } from './server.js';

const port = resolvePort();
startServer({ port })
  .then(() => console.log(`Editora backend listening on http://${HOST}:${port} (this computer only)`))
  .catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Close the other Editora window, or set EDITORA_PORT to a different number.`);
    } else {
      console.error('Backend failed to start:', error.message);
    }
    process.exit(1);
  });
