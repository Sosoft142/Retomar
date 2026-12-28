import {paint} from './paint.js';
let lut;
self.onmessage=({data})=>{
 const {generation,pattern,phase,width,height}=data;
 if(data.lut)lut=data.lut;
 const image=data.image||new ImageData(width,height);
 paint({im:image,putImageData(){}},pattern,phase,lut);
 self.postMessage({generation,image},[image.data.buffer]);
};
