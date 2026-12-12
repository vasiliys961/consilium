/** Generates a short-lived, PRIVATE development CA and LAN certificate. Never installs trust or disables browser verification. */
import {mkdirSync,existsSync,writeFileSync,chmodSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {resolve,join} from 'node:path';import {isIP} from 'node:net';import {networkInterfaces} from 'node:os';
const ip=process.argv[2];if(!ip||!isIP(ip)||!Object.values(networkInterfaces()).flat().some(x=>x?.address===ip&&!x.internal))throw Error('Pass this Mac’s current LAN IP; no network settings will be changed.');
if(!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))throw Error('LC1a is restricted to an RFC1918 LAN IPv4 address.');
const root=resolve('.runtime/lc1a/tls');mkdirSync(root,{recursive:true,mode:0o700});if(existsSync(join(root,'ca-key.pem')))throw Error('TLS material already exists. Preserve it; use a separate test checkout for rotation.');
const run=args=>{const result=spawnSync('openssl',args,{stdio:['ignore','ignore','pipe']});if(result.status!==0)throw Error('Local OpenSSL certificate generation failed; no trust was installed.');};
run(['req','-x509','-newkey','rsa:2048','-noenc','-days','14','-keyout',join(root,'ca-key.pem'),'-out',join(root,'ca.pem'),'-subj','/CN=Consilium LC1a Local Test CA','-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext',`nameConstraints=critical,permitted;DNS:localhost,permitted;IP:127.0.0.1/255.255.255.255,permitted;IP:${ip}/255.255.255.255`,'-addext','keyUsage=critical,keyCertSign,cRLSign']);
run(['req','-new','-newkey','rsa:2048','-noenc','-keyout',join(root,'server-key.pem'),'-out',join(root,'server.csr'),'-subj','/CN=Consilium LC1a LAN test']);
const extensions=join(root,'server.ext');writeFileSync(extensions,`basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1,IP:${ip}\n`,{mode:0o600});
run(['x509','-req','-in',join(root,'server.csr'),'-CA',join(root,'ca.pem'),'-CAkey',join(root,'ca-key.pem'),'-CAcreateserial','-days','7','-extfile',extensions,'-out',join(root,'server.pem')]);
run(['x509','-in',join(root,'ca.pem'),'-outform','DER','-out',join(root,'Consilium-LC1a-Test-CA.cer')]);
for(const file of ['ca-key.pem','server-key.pem'])chmodSync(join(root,file),0o600);
console.log('Prepared local test TLS files. No trust store, network setting or service was changed.');console.log('Public CA certificate (not a key): '+join(root,'ca.pem'));console.log('LAN origin: https://'+ip+':3247');
