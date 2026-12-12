// Separate loopback profile; never starts or replaces the accepted 3107/3207/3247 instances.
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
process.env.NEXT_PUBLIC_CONCILIUM_PREVIEW='1';
process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW='1';
process.env.NEXT_TELEMETRY_DISABLED='1';
const cli=require.resolve('next/dist/bin/next');
const command=process.argv.includes('--build')?'build':process.argv.includes('--production')?'start':'dev';
if(command!=='dev')process.env.CONSILIUM_PROTOCOL_BUILD='1';
process.argv=[process.execPath,cli,command,...(command==='build'?[]:['--hostname','127.0.0.1','--port','3257'])];
await import(cli);
