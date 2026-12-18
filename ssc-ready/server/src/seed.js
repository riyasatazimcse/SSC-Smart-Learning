import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {User,Subject,Chapter,Question} from './models.js';
await mongoose.connect(process.env.MONGO_URI);
const adminEmail=process.env.ADMIN_EMAIL?.toLowerCase();
const adminPassword=process.env.ADMIN_PASSWORD;
if(!adminEmail || !adminPassword || adminPassword.length < 12) {
 console.error('Set ADMIN_EMAIL and a unique ADMIN_PASSWORD (at least 12 characters) before seeding.');
 await mongoose.disconnect();
 process.exit(1);
}
if(!await User.exists({email:adminEmail})) await User.create({name:'Platform Admin',email:adminEmail,passwordHash:await bcrypt.hash(adminPassword,12),role:'admin'});
const subjects=[
 ['Bangla 1st Paper','বাংলা ১ম পত্র','Common'],['Bangla 2nd Paper','বাংলা ২য় পত্র','Common'],
 ['English 1st Paper','ইংরেজি ১ম পত্র','Common'],['English 2nd Paper','ইংরেজি ২য় পত্র','Common'],
 ['Mathematics','গণিত','Common'],['Higher Mathematics','উচ্চতর গণিত','Science'],
 ['Physics','পদার্থবিজ্ঞান','Science'],['Chemistry','রসায়ন','Science'],['Biology','জীববিজ্ঞান','Science'],
 ['ICT','তথ্য ও যোগাযোগ প্রযুক্তি','Common'],['Accounting','হিসাববিজ্ঞান','Business Studies'],
 ['Finance and Banking','ফিন্যান্স ও ব্যাংকিং','Business Studies'],
 ['Business Entrepreneurship','ব্যবসায় উদ্যোগ','Business Studies'],
 ['Bangladesh and Global Studies','বাংলাদেশ ও বিশ্বপরিচয়','Common'],
 ['Geography and Environment','ভূগোল ও পরিবেশ','Humanities'],
 ['History of Bangladesh and World Civilization','বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা','Humanities'],
 ['Civics and Citizenship','পৌরনীতি ও নাগরিকতা','Humanities'],
 ['Religion and Moral Education','ধর্ম ও নৈতিক শিক্ষা','Common']
];
for(const [name,nameBn,group] of subjects){
 let s=await Subject.findOne({name});
 if(!s)s=await Subject.create({name,nameBn,group});
 let c=await Chapter.findOne({subject:s._id});
 if(!c)c=await Chapter.create({subject:s._id,title:'Introduction',titleBn:'প্রাথমিক আলোচনা',order:1});
 if(!await Question.exists({chapter:c._id})) await Question.create([
  {subject:s._id,chapter:c._id,prompt:'Which option represents a valid learning practice?',promptBn:'কোনটি কার্যকর শেখার অভ্যাস?',options:['Regular practice','Avoiding revision','Skipping examples','Never checking answers'],optionsBn:['নিয়মিত অনুশীলন','পুনরাবৃত্তি না করা','উদাহরণ বাদ দেওয়া','উত্তর যাচাই না করা'],correctIndex:0,explanation:'Regular practice strengthens understanding.',explanationBn:'নিয়মিত অনুশীলন বোঝাপড়া দৃঢ় করে।'},
  {subject:s._id,chapter:c._id,prompt:'Why should students review mistakes?',promptBn:'শিক্ষার্থীদের ভুল পর্যালোচনা করা উচিত কেন?',options:['To learn from them','To ignore concepts','To reduce practice','To avoid feedback'],optionsBn:['ভুল থেকে শিখতে','ধারণা এড়িয়ে যেতে','অনুশীলন কমাতে','মতামত এড়াতে'],correctIndex:0,explanation:'Reviewing mistakes helps identify gaps in understanding.',explanationBn:'ভুল পর্যালোচনা করলে শেখার ঘাটতি বোঝা যায়।'}
 ]);
}
console.log('Seed complete. Add verified curriculum-aligned questions before student use.');
await mongoose.disconnect();
