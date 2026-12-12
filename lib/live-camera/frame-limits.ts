export const FRAME_MAX_BYTES=256*1024,FRAME_INTERVAL_MS=250,FRAME_TTL_MS=1500,FRAME_MAX_WIDTH=1280,FRAME_MAX_HEIGHT=720;
/** Read dimensions without decoding or retaining unbounded image pixels on the server. */
export function jpegDimensions(bytes:Uint8Array):{width:number;height:number}|null{
 if(bytes.length<12||bytes.length>FRAME_MAX_BYTES||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return null;
 let offset=2;
 while(offset+4<=bytes.length){
  if(bytes[offset++]!==255)return null;while(bytes[offset]===255)offset++;
  const marker=bytes[offset++];if(marker===218||marker===217)return null;
  if(marker===1||marker>=208&&marker<=215)continue;
  const length=(bytes[offset]<<8)|bytes[offset+1];if(length<2||offset+length>bytes.length)return null;
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
   if(length<8)return null;const height=(bytes[offset+3]<<8)|bytes[offset+4],width=(bytes[offset+5]<<8)|bytes[offset+6];
   return width>0&&height>0&&width<=FRAME_MAX_WIDTH&&height<=FRAME_MAX_HEIGHT?{width,height}:null;
  }
  offset+=length;
 }
 return null;
}
