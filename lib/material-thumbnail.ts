export type ThumbnailMaterial={name:string;sha256?:string;image?:string|boolean;imageData?:string|null;url?:string;binary?:string|null;frames?:Array<{image:string}>|null};
/** Never add an external image fetch merely to show a local file preview. */
export function materialThumbnail(file:ThumbnailMaterial):string|null{
 const value=typeof file.image==='string'?file.image:file.imageData||file.frames?.[0]?.image||(file.image===true?file.url:undefined);
 if(typeof value==='string'&&(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)||/^blob:/.test(value)))return value;
 // Module exports retain original raster bytes instead of the intake image field.
 const binary=file.binary;if(typeof binary!=='string'||binary.length>12*1024*1024||!/^[a-z0-9+/=]+$/i.test(binary))return null;
 const mime=/\.png$/i.test(file.name)&&binary.startsWith('iVBORw0KGgo')?'png':/\.jpe?g$/i.test(file.name)&&binary.startsWith('/9j/')?'jpeg':null;
 return mime?'data:image/'+mime+';base64,'+binary:null;
}
export function materialFileType(name:string){return (name.match(/\.([a-z0-9]{1,8})$/i)?.[1]??'FILE').toUpperCase();}
