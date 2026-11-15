"""Add clearly labeled fictional tutor accounts for a presentation demo."""
import json


def seed_profiles(connection, profiles, timestamp, *, update_existing=False):
    for profile in profiles:
        email = f"demo.{profile['demo_slug']}@mentora.invalid"
        connection.execute('INSERT OR IGNORE INTO users(email,role,created_at) VALUES(?,?,?)', (email, 'teacher', timestamp))
        user_id = connection.execute('SELECT id FROM users WHERE email=?', (email,)).fetchone()[0]
        if update_existing:
            connection.execute('''INSERT INTO profiles(user_id,profile_json,complete,verification_status,updated_at)
                VALUES(?,?,1,'approved',?) ON CONFLICT(user_id) DO UPDATE SET
                profile_json=excluded.profile_json,complete=1,verification_status='approved',updated_at=excluded.updated_at''',
                (user_id, json.dumps(profile), timestamp))
        else:
            connection.execute('''INSERT OR IGNORE INTO profiles(user_id,profile_json,complete,verification_status,updated_at)
                VALUES(?,?,1,'approved',?)''', (user_id, json.dumps(profile), timestamp))


def seed_demo_tutors():
    from app import ROOT, db, now_iso
    profiles = json.loads((ROOT / 'data' / 'demo_tutors.json').read_text())
    with db() as connection:
        seed_profiles(connection, profiles, now_iso(), update_existing=True)
    print(f'Added or updated {len(profiles)} fictional demo tutor profiles.')


if __name__ == '__main__':
    seed_demo_tutors()
