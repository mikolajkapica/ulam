# Web Worker Database Architecture

## Overview

The database layer has been refactored to run in a Web Worker, moving all SQLite operations off the main thread. This prevents UI blocking during database operations and improves overall application performance.

## Architecture

### Components

1. **`local-db.ts`** - Main thread client
   - Exposes the same API as before
   - Manages worker lifecycle
   - Handles message passing to/from worker
