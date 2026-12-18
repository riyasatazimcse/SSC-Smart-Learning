import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User,Subject,Chapter,Question,Attempt } from './models.js';
import { auth,admin } from './middleware.js';

const app=express();
app.use(helmet());
app.use(cors({origin:process.env.CLIENT_ORIGIN?.split(',')||'http://localhost:5173'}));
app.use(express.json({limit:'2mb'}));
app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:50}));
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const tokenFor=user=>jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:'7d'});
const publicUser=u=>({id:u._id,name:u.name,email:u.email,role:u.role,displayName:u.displayName||u.name});

app.get('/api/health',(req,res)=>res.json({status:'ok'}));
app.post('/api/auth/register',asyncRoute(async(req,res)=>{
 const {name,email,password,displayName}=req.body;
 if(!name||!email||!password||password.length<8) return res.status(400).json({message:'Name, email and password (8+ characters) are required'});
 if(await User.exists({email:email.toLowerCase()})) return res.status(409).json({message:'Email already registered'});
 const user=await User.create({name,email,passwordHash:await bcrypt.hash(password,12),displayName});
 res.status(201).json({token:tokenFor(user),user:publicUser(user)});
}));
app.post('/api/auth/login',asyncRoute(async(req,res)=>{
 const user=await User.findOne({email:req.body.email?.toLowerCase()});
 if(!user||!await bcrypt.compare(req.body.password||'',user.passwordHash)) return res.status(401).json({message:'Incorrect email or password'});
 res.json({token:tokenFor(user),user:publicUser(user)});
}));
app.get('/api/auth/me',auth,(req,res)=>res.json({user:publicUser(req.user)}));

app.get('/api/subjects',asyncRoute(async(req,res)=>{
 const filter={}; if(req.query.group) filter.group=req.query.group;
 if(req.query.board) filter.board={$in:[req.query.board,'All Boards']};
 res.json(await Subject.find(filter).sort({group:1,name:1}));
}));
app.post('/api/subjects',auth,admin,asyncRoute(async(req,res)=>res.status(201).json(await Subject.create(req.body))));
app.put('/api/subjects/:id',auth,admin,asyncRoute(async(req,res)=>res.json(await Subject.findByIdAndUpdate(req.params.id,req.body,{new:true,runValidators:true}))));
app.delete('/api/subjects/:id',auth,admin,asyncRoute(async(req,res)=>{await Subject.findByIdAndDelete(req.params.id);res.json({message:'Subject deleted'});}));
app.get('/api/subjects/:id/chapters',asyncRoute(async(req,res)=>res.json(await Chapter.find({subject:req.params.id}).sort({order:1}))));
app.post('/api/subjects/:id/chapters',auth,admin,asyncRoute(async(req,res)=>res.status(201).json(await Chapter.create({...req.body,subject:req.params.id}))));
app.get('/api/chapters/:id/questions',asyncRoute(async(req,res)=>res.json({count:await Question.countDocuments({chapter:req.params.id})})));
app.post('/api/questions',auth,admin,asyncRoute(async(req,res)=>res.status(201).json(await Question.create(req.body))));

app.post('/api/quizzes/start',auth,asyncRoute(async(req,res)=>{
 const {subjectId,chapterId,count=10,mode='chapter'}=req.body;
 const n=Math.min(50,Math.max(1,Number(count)||10));
 const filter={subject:subjectId}; if(chapterId) filter.chapter=chapterId;
 let questions=await Question.aggregate([{$match:{subject:new mongoose.Types.ObjectId(subjectId),...(chapterId?{chapter:new mongoose.Types.ObjectId(chapterId)}:{})}},{$sample:{size:n}}]);
 if(!questions.length) return res.status(404).json({message:'No questions found for this selection'});
 const attempt=await Attempt.create({user:req.user._id,subject:subjectId,chapter:chapterId,questions:questions.map(q=>q._id),total:questions.length,answers:questions.map(q=>({question:q._id,selectedIndex:-1}))});
 res.status(201).json({attemptId:attempt._id,questions:questions.map(({_id,prompt,promptBn,options,optionsBn})=>({_id,prompt,promptBn,options,optionsBn})),durationSeconds:questions.length*60});
}));
app.post('/api/quizzes/:id/submit',auth,asyncRoute(async(req,res)=>{
 const attempt=await Attempt.findOne({_id:req.params.id,user:req.user._id,status:'in_progress'});
 if(!attempt) return res.status(404).json({message:'Quiz not found or already submitted'});
 const submitted=Array.isArray(req.body.answers)?req.body.answers:[];
 const qs=await Question.find({_id:{$in:attempt.questions}});
 let correct=0,wrong=0,unanswered=0;
 const details=attempt.questions.map(id=>{
  const q=qs.find(x=>x._id.equals(id));
  const answer=submitted.find(a=>String(a.questionId)===String(id));
  const selected=Number.isInteger(answer?.selectedIndex)?answer.selectedIndex:-1;
  if(selected<0) unanswered++; else if(selected===q.correctIndex) correct++; else wrong++;
  return {questionId:id,prompt:q.prompt,options:q.options,selectedIndex:selected,correctIndex:q.correctIndex,explanation:q.explanation};
 });
 attempt.answers=details.map(d=>({question:d.questionId,selectedIndex:d.selectedIndex}));
 attempt.correct=correct;attempt.wrong=wrong;attempt.unanswered=unanswered;
 attempt.score=correct;attempt.percentage=Math.round(correct/attempt.total*100);
 attempt.status='submitted';attempt.submittedAt=new Date();await attempt.save();
 res.json({total:attempt.total,correct,wrong,unanswered,score:attempt.score,percentage:attempt.percentage,details});
}));
app.get('/api/dashboard',auth,asyncRoute(async(req,res)=>{
 const attempts=await Attempt.find({user:req.user._id,status:'submitted'}).populate('subject','name nameBn').sort({submittedAt:-1}).limit(10);
 const total=await Attempt.countDocuments({user:req.user._id,status:'submitted'});
 const avg=total?Math.round(attempts.reduce((s,a)=>s+a.percentage,0)/attempts.length):0;
 res.json({totalQuizzes:total,averageScore:avg,bestScore:attempts.length?Math.max(...attempts.map(a=>a.percentage)):0,recent:attempts});
}));
app.get('/api/leaderboard',asyncRoute(async(req,res)=>{
 const days={daily:1,weekly:7,monthly:30}[req.query.period]||7;
 const since=new Date(Date.now()-days*86400000);
 const rows=await Attempt.aggregate([{$match:{status:'submitted',submittedAt:{$gte:since}}},{$group:{_id:'$user',points:{$sum:'$score'},quizzes:{$sum:1}}},{$sort:{points:-1}},{$limit:50},{$lookup:{from:'users',localField:'_id',foreignField:'_id',as:'u'}},{$unwind:'$u'},{$project:{displayName:{$ifNull:['$u.displayName','$u.name']},points:1,quizzes:1}}]);
 res.json(rows);
}));
app.post('/api/admin/questions/import',auth,admin,asyncRoute(async(req,res)=>{
 const rows=req.body.questions;
 if(!Array.isArray(rows)||rows.length>500) return res.status(400).json({message:'Provide up to 500 parsed question objects'});
 const inserted=await Question.insertMany(rows,{ordered:false});res.status(201).json({imported:inserted.length});
}));
app.get('/api/admin/students',auth,admin,asyncRoute(async(req,res)=>res.json(await User.find({role:'student'}).select('name email displayName createdAt').limit(500))));
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({message:'Server error',detail:process.env.NODE_ENV==='development'?err.message:undefined});});
const port=process.env.PORT||5000;
await mongoose.connect(process.env.MONGO_URI);
app.listen(port,()=>console.log(`SSC API running on ${port}`));
