import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
//import { createClient } from '@supabase/supabase-js';

/*
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
*/

export default function OriginalAuth() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data }) => setProfile(data));
  }, [user]);

  const signInWithGoogle = () =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });

  const signOut = () => supabase.auth.signOut();

  return (
    <div style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <h2>Doomscrolling – Auth Test</h2>
      {!user ? (
        <button onClick={signInWithGoogle}>Prijavi se Googleom</button>
      ) : (
        <div>
          <p>Prijavljen kao: <strong>{user.email}</strong></p>
          <p>Profil u bazi: {profile ? `OK (limit: ${profile.daily_video_limit} videa)` : 'Učitavanje / Nije pronađen'}</p>
          <button onClick={signOut}>Odjava</button>
        </div>
      )}
    </div>
  );
}