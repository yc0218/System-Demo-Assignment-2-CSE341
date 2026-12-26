// Asks the running server for protected pages with each demo account and prints the answers.
const server = process.argv[2] ?? 'http://localhost:3000';
const AINA = '20000000-0000-4000-8000-000000000001';
const KAVIN = '20000000-0000-4000-8000-000000000004';

async function login(path, body) {
  const response = await fetch(`${server}/api/v1/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`Login failed: ${(await response.json()).error}`);
  return (await response.json()).token;
}
async function ask(who, what, token, path) {
  const response = await fetch(`${server}/api/v1${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const answer = response.ok ? 'allowed' : (await response.json()).error;
  console.log(`${who.padEnd(20)} ${what.padEnd(28)} ${response.status}  ${answer}`);
}

try {
  const child = await login('picture-login', { studentId: AINA, icons: ['cat', 'star', 'ball'] });
  const teacher = await login('staff-login', { email: 'farah@ppdk.demo', password: 'teacher-demo-1' });
  const admin = await login('staff-login', { email: 'admin@ppdk.demo', password: 'admin-demo-1' });
  console.log();
  await ask('Nobody logged in', 'opens user accounts', null, '/admin/users');
  await ask('Child (Aina)', 'opens user accounts', child, '/admin/users');
  await ask('Teacher (Farah)', 'opens user accounts', teacher, '/admin/users');
  await ask('Administrator', 'opens user accounts', admin, '/admin/users');
  await ask('Teacher (Farah)', 'opens Aina, own class', teacher, `/teacher/students/${AINA}/progress`);
  await ask('Teacher (Farah)', 'opens Kavin, other class', teacher, `/teacher/students/${KAVIN}/progress`);
  console.log();
} catch (error) {
  console.error(error.cause ? `Cannot reach ${server}. Run "npm run demo" first.` : error.message);
  process.exit(1);
}
