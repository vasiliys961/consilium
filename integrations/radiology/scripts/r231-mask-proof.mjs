/** Independent offline verification of bounded native mask responses.
 * No browser automation, models, credentials or network calls in this module. */
import {createHash} from 'node:crypto';
const fail=()=>{throw Error('Mask proof does not match the exact source, range or NIfTI grid');};
export function inspectSlab(raw,encoded,request,result,start,count){
 const bytes=Buffer.from(raw);let proof;try{if(typeof encoded!=='string'||encoded.length>8192)fail();proof=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));}catch{fail();}
 const dimensions=request.geometry.dimensions;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||start<0||count<3||count>32||start+count>dimensions[2])fail();
 const affine=[...request.geometry.affineLps];for(let row=0;row<3;row++)affine[row*4+3]+=affine[row*4+2]*start;
 const geometry={dimensions:[dimensions[0],dimensions[1],count],affineLps:affine};
 if(!proof||proof.schema!=='opus-full-ct-slab/v1'||proof.requestId!==request.requestId||proof.sourceIdentitySha256!==request.sourceIdentitySha256||proof.inputSha256!==request.inputSha256||proof.fullMaskSha256!==result.maskSha256||proof.start!==start||proof.count!==count||proof.sourceFrameCount!==dimensions[2]||JSON.stringify(proof.geometry)!==JSON.stringify(geometry)||createHash('sha256').update(bytes).digest('hex')!==proof.slabMaskSha256)fail();
 const voxels=dimensions[0]*dimensions[1]*count;if(!Number.isSafeInteger(voxels)||voxels<1||voxels>8388608||bytes.length!==352+voxels||bytes.readInt32LE(0)!==348||bytes.readInt16LE(40)!==3||bytes.readInt16LE(70)!==2||bytes.readInt16LE(72)!==8||bytes.toString('ascii',344,347)!=='n+1')fail();
 geometry.dimensions.forEach((value,index)=>{if(bytes.readInt16LE(42+index*2)!==value)fail();});
 affine.forEach((value,index)=>{const actual=bytes.readFloatLE(280+index*4),expected=index<8?-value:value;if(!Number.isFinite(actual)||Math.abs(actual-expected)>Math.max(1,Math.abs(expected))*1e-5)fail();});
 const counts=[0,0,0];for(const label of bytes.subarray(352)){if(label>2)fail();counts[label]++;}return {counts,proof};
}
export function fullMaskHeader(input){if(input.length<352||input.readInt32LE(0)!==348)fail();const output=Buffer.from(input.subarray(0,352));output.writeInt16LE(2,70);output.writeInt16LE(8,72);return output;}
