import React from 'react';
import { View } from 'react-native';
type Name = 'user-circle'|'eye'|'eye-slash'|'filter'|'clipboard-edit'|'package'|'user-plus'|'plus'|'search'|'grid'|'users'|'receipt'|'settings'|'edit'|'trash'|'minus';
export default function LineIcon({name,size=22,color='#163b47'}:{name:Name;size?:number;color?:string}) {
 const s=size, bw=Math.max(1.5,s*.075);
 const box=(left:number,top:number,width:number,height:number,radius=s*.08,extra:any={})=><View style={{position:'absolute',left,top,width,height,borderWidth:bw,borderColor:color,borderRadius:radius,...extra}}/>;
 const fill=(left:number,top:number,width:number,height:number,rotate='0deg')=><View style={{position:'absolute',left,top,width,height,backgroundColor:color,borderRadius:s*.08,transform:[{rotate}]}}/>;
 if(name==='plus') return <View style={{width:s,height:s}}>{fill(s*.12,s*.46,s*.76,s*.08)}{fill(s*.46,s*.12,s*.08,s*.76)}</View>;
 if(name==='minus') return <View style={{width:s,height:s}}>{fill(s*.12,s*.46,s*.76,s*.08)}</View>;
 if(name==='filter') return <View style={{width:s,height:s}}>
  {fill(s*.13,s*.16,s*.74,bw*1.25)}
  {fill(s*.19,s*.16,s*.09,s*.48,'-42deg')}
  {fill(s*.72,s*.16,s*.09,s*.48,'42deg')}
  {fill(s*.43,s*.47,s*.14,bw*1.2)}
  {fill(s*.465,s*.48,bw*1.3,s*.34)}
  {fill(s*.43,s*.8,s*.14,bw*1.2)}
 </View>;
 if(name==='eye'||name==='eye-slash') return <View style={{width:s,height:s}}>
  <View style={{position:'absolute',left:s*.06,top:s*.22,width:s*.88,height:s*.56,borderWidth:bw,borderColor:color,borderRadius:s*.5,transform:[{scaleY:.92}]}} />
  <View style={{position:'absolute',left:s*.37,top:s*.37,width:s*.26,height:s*.26,borderWidth:bw,borderColor:color,borderRadius:s*.5,backgroundColor:'transparent'}} />
  {name==='eye-slash'&&<View style={{position:'absolute',left:-s*.04,top:s*.46,width:s*1.08,height:bw*1.5,backgroundColor:color,transform:[{rotate:'-45deg'}],borderRadius:bw}} />}
 </View>;
 if(name==='user-circle') return <View style={{width:s,height:s}}>{box(s*.07,s*.07,s*.86,s*.86,s*.5)}{box(s*.37,s*.23,s*.26,s*.26,s*.5)}{box(s*.22,s*.58,s*.56,s*.27,s*.3,{borderBottomWidth:0})}</View>;
 if(name==='user-plus') return <View style={{width:s,height:s}}>{box(s*.12,s*.08,s*.48,s*.48,s*.5)}{box(s*.06,s*.58,s*.58,s*.3,s*.3,{borderBottomWidth:0})}{fill(s*.62,s*.37,s*.32,s*.07)}{fill(s*.745,s*.245,s*.07,s*.32)}</View>;
 if(name==='package') return <View style={{width:s,height:s}}>{box(s*.14,s*.2,s*.72,s*.68,s*.04)}{fill(s*.47,s*.2,s*.07,s*.68)}{fill(s*.2,s*.39,s*.6,s*.07,'25deg')}</View>;
 if(name==='clipboard-edit') return <View style={{width:s,height:s}}>{box(s*.18,s*.17,s*.62,s*.74,s*.05)}{box(s*.35,s*.07,s*.3,s*.18,s*.04,{backgroundColor:'#fff'})}{fill(s*.3,s*.43,s*.34,s*.05)}{fill(s*.3,s*.59,s*.34,s*.05)}{fill(s*.68,s*.55,s*.13,s*.38,'42deg')}</View>;
 if(name==='search') return <View style={{width:s,height:s}}>{box(s*.1,s*.08,s*.56,s*.56,s*.5)}{fill(s*.58,s*.6,s*.38,s*.07,'48deg')}</View>;
 if(name==='grid') return <View style={{width:s,height:s,flexDirection:'row',flexWrap:'wrap',gap:s*.1,padding:s*.08}}>{[0,1,2,3].map(i=><View key={i} style={{width:s*.34,height:s*.34,borderWidth:bw,borderColor:color,borderRadius:s*.05}}/>)}</View>;
 if(name==='users') return <View style={{width:s,height:s}}>{box(s*.32,s*.1,s*.34,s*.34,s*.5)}{box(s*.13,s*.55,s*.7,s*.32,s*.3,{borderBottomWidth:0})}</View>;
 if(name==='receipt') return <View style={{width:s,height:s}}>{box(s*.2,s*.1,s*.6,s*.8,s*.04)}{fill(s*.32,s*.38,s*.36,s*.05)}{fill(s*.32,s*.55,s*.36,s*.05)}{fill(s*.32,s*.72,s*.36,s*.05)}</View>;
 if(name==='settings') return <View style={{width:s,height:s,alignItems:'center',justifyContent:'center'}}>{box(s*.12,s*.12,s*.76,s*.76,s*.5)}{box(s*.37,s*.37,s*.26,s*.26,s*.5,{backgroundColor:'#fff'})}</View>;
 if(name==='edit') return <View style={{width:s,height:s}}>{fill(s*.42,s*.08,s*.17,s*.78,'42deg')}{box(s*.12,s*.72,s*.28,s*.17,s*.02,{borderTopWidth:0,borderRightWidth:0})}</View>;
 return <View style={{width:s,height:s}}>{box(s*.2,s*.2,s*.6,s*.72,s*.05)}{fill(s*.34,s*.08,s*.32,s*.07)}</View>;
}
