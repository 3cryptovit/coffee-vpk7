import {createApp} from './server.mjs';
import {listen} from './http.mjs';
const app=createApp({publicQr:true,mode:'public',origin:process.env.FRONTEND_ORIGIN});
console.log('PromoPass · публичный QR API goqr.me:',await listen(app,Number(process.env.PORT||5080)));
