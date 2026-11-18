import mongoose from 'mongoose';
import {checkedStickers} from '../../../shared/media-stickers.mjs';
const sticker=new mongoose.Schema({id:String,text:String,textX:Number,textY:Number,textSize:Number,textWidth:Number,textFont:String,textStyle:String,textColor:String,textAlign:String},{_id:false,strict:'throw'});
export const stickerField={type:[sticker],default:undefined,validate:{validator:value=>{try{checkedStickers(value?.map(row=>row.toObject?row.toObject():row)||[]);return true;}catch{return false;}},message:'Invalid media stickers'}};
