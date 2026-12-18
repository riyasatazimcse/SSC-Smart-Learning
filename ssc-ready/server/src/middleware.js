import jwt from 'jsonwebtoken';
import { User } from './models.js';

export async function auth(req,res,next){
  try{
    const token=(req.headers.authorization||'').replace(/^Bearer\s+/,'');
    if(!token) return res.status(401).json({message:'Authentication required'});
    const payload=jwt.verify(token,process.env.JWT_SECRET);
    req.user=await User.findById(payload.id).select('-passwordHash');
    if(!req.user) return res.status(401).json({message:'Account not found'});
    next();
  }catch{return res.status(401).json({message:'Invalid or expired token'});}
}
export function admin(req,res,next){
  if(req.user?.role!=='admin') return res.status(403).json({message:'Admin access required'});
  next();
}
