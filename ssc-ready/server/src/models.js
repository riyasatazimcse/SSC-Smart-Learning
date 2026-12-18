import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const userSchema = new Schema({
  name:{type:String,required:true,trim:true,maxlength:60},
  email:{type:String,required:true,unique:true,lowercase:true,trim:true},
  passwordHash:{type:String,required:true},
  role:{type:String,enum:['student','admin'],default:'student'},
  displayName:{type:String,trim:true,maxlength:30}
},{timestamps:true});

const subjectSchema = new Schema({
  name:{type:String,required:true}, nameBn:{type:String,required:true},
  group:{type:String,enum:['Science','Business Studies','Humanities','Common'],default:'Common'},
  board:{type:String,default:'All Boards'}, code:{type:String,default:''}
},{timestamps:true});

const chapterSchema = new Schema({
  subject:{type:Schema.Types.ObjectId,ref:'Subject',required:true},
  title:{type:String,required:true}, titleBn:{type:String,required:true}, order:{type:Number,default:1}
},{timestamps:true});

const questionSchema = new Schema({
  subject:{type:Schema.Types.ObjectId,ref:'Subject',required:true},
  chapter:{type:Schema.Types.ObjectId,ref:'Chapter',required:true},
  topic:{type:String,default:''}, prompt:{type:String,required:true},
  promptBn:{type:String,default:''},
  options:{type:[String],validate:v=>v.length===4,required:true},
  optionsBn:{type:[String],default:[]},
  correctIndex:{type:Number,min:0,max:3,required:true},
  explanation:{type:String,default:''}, explanationBn:{type:String,default:''},
  year:{type:Number}, board:{type:String,default:'All Boards'}
},{timestamps:true});

const attemptSchema = new Schema({
  user:{type:Schema.Types.ObjectId,ref:'User',required:true,index:true},
  subject:{type:Schema.Types.ObjectId,ref:'Subject',required:true},
  chapter:{type:Schema.Types.ObjectId,ref:'Chapter'},
  questions:[{type:Schema.Types.ObjectId,ref:'Question'}],
  answers:[{question:{type:Schema.Types.ObjectId,ref:'Question'},selectedIndex:{type:Number,default:-1}}],
  total:{type:Number,required:true}, correct:{type:Number,default:0},
  wrong:{type:Number,default:0}, unanswered:{type:Number,default:0},
  score:{type:Number,default:0}, percentage:{type:Number,default:0},
  status:{type:String,enum:['in_progress','submitted'],default:'in_progress'},
  startedAt:{type:Date,default:Date.now}, submittedAt:{type:Date}
},{timestamps:true});

export const User=model('User',userSchema);
export const Subject=model('Subject',subjectSchema);
export const Chapter=model('Chapter',chapterSchema);
export const Question=model('Question',questionSchema);
export const Attempt=model('Attempt',attemptSchema);
