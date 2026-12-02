import { isSupabaseConfigured } from './config/supabase.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5002;
const app = createApp();

app.listen(PORT, () => {
  console.log(`OPMS Backend API running at http://localhost:${PORT}`);
  if (!isSupabaseConfigured()) {
    console.warn(
      'WARNING: Supabase credentials are not configured yet. Copy backend/.env.example to backend/.env and add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.'
    );
  }
});
