// No POSIX-only environment assignment: the npm entry point also works in Windows shells.
process.env.CONSILIUM_LC1A='1';
await import('../live-camera-server.ts');
