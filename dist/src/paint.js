const {sin,cos,exp,sqrt}=Math;
export function paint(ctx,i,time,lut){
let {width:w,height:h,data:o}=ctx.im,n=0,t=time,scale=Math.min(w,h)*.6+Math.max(w,h)*.4;
for(let y=0;y<h;y++){
let Y=(y-h/2)/scale*1.17,A=.21*sin(4.8*Y+t)+.13*cos(3*Y-2*t),B=.18*sin(3*Y-t),C=.12*cos(5*Y+t);
for(let x=0;x<w;x++){
let X=(x-w/2)/scale*1.17,d;
if(i===1){
let u=X+A+.115*sin(3.4*X-3*Y+t),v=Y+.23*sin(3.7*u-1.8*Y-t)+.12*cos(2*X+t)+B;
u+=.18*cos(4.7*v+1.6*u+2*t);v+=.11*sin(4.2*u+2.3*v+t);
d=.48+.34*sin(2.95*v+1.5*u+.6*sin(t))+.139*cos(3.3*u-2*v+t)+C*.48;
}else if(i===2){
let u=X+.2*sin(3*Y+t)+.13*cos(3*X+Y-t),v=Y+.26*cos(3.3*u+t)+.14*sin(4*u-2*Y-.65*t);
let r=10*v+3*u+.8*sin(8*v-t);d=.49+.19*sin(r)+.16*sin(1.8*v+2*u+t)+.075*cos(2*r+.45)+.075*sin(4*u-t);
}else if(i===3){
let z=Y+.18*cos(3.8*X+t)+.045*sin(9*X-t)+.09*sin(t*.73),curtain=.064*cos(10*X+2*z+t)+.017*sin(24*X-4*z+2*t);
d=.03+.11*(Y+.5)+.54*exp(-13*(z+curtain)**2)+.19*exp(-105*(z-.09+curtain)**2)+.11*sin(3*X+t)*exp(-8*z*z);
}else if(i===4){
let u=X+.17*sin(3*Y+t)+.07*cos(4*X-t),v=Y+.2*sin(3*X-t);
d=.46+.19*sin(3.6*u+t*.7)+.16*cos(4.1*v-t)+.083*cos(6*u+4*v+t)+.047*sin(6*v-5*u+t*.7);
}else if(i===5){let u=X+.56+.26*sin(t*.7),v=Y-.52+.21*cos(t*.8),r=sqrt(u*u+v*v*.94);
let f=15*r-t*1.6+.42*cos(3*X+t);d=.32+.16*sin(4*r+t*.6)+.205*cos(f)+.055*sin(2*f)+.075*cos(3*f+.6);
}
if(i>=6){
 let a,b,c,r;
 if(i===6){
  // Two wide, gently crossing tidal fronts.
  const u=X+.19*Y, v=Y-.29*X;
  const top=v+.155*sin(3.6*u+.78*t)+.095*cos(1.9*u-.54*t);
  const low=v-.21+.17*cos(3*u-.68*t)+.07*sin(4*u+.33*t);
  a=.5+.5*Math.tanh(5.4*top);
  b=.5+.5*Math.tanh(7*low);
  c=.46*exp(-54*(top+.04)**2)*(.7+.3*cos(3*u-.8*t));
  r=.18+.14*sin(2.8*u+.64*t);
 }else{
  // Overlapping washes, with a slight bloom along their edges.
  const u=X+.055*sin(4*Y+.55*t),v=Y+.045*cos(4*X-.64*t);
  const p=(u+.30-.24*cos(.82*t))**2+1.4*(v+.18-.21*sin(.72*t))**2;
  const q=1.25*(u-.32-.22*sin(.59*t))**2+(v-.14-.26*cos(.87*t))**2;
  const z=(u-.15*cos(.67*t))**2+1.35*(v-.38+.16*sin(.92*t))**2;
  a=.89*exp(-4.8*p);
  b=.91*exp(-4.3*q);
  c=.71*exp(-6*z)+.13*exp(-110*(p-.20)**2);
  r=.17+.17*exp(-55*(q-.26)**2);
 }
 for(let k=0;k<3;k++){
  let shade=lut[3*350+k]*(1-a)+lut[3*1150+k]*a;
  shade=shade*(1-b)+lut[3*(i===7?3020:2510)+k]*b;
  shade=shade*(1-c)+lut[3*1760+k]*c;
  o[n++]=shade*(1-r)+lut[3*3590+k]*r;
 }
 o[n++]=255;continue;
}
let j=3*Math.max(0,Math.min(4095,d*4095|0));
o[n++]=lut[j];o[n++]=lut[j+1];o[n++]=lut[j+2];o[n++]=255;
}}
ctx.putImageData(ctx.im,0,0);
}
