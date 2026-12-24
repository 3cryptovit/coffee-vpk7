import {createApp} from './server.mjs';
import {createPartner} from './partner.mjs';
import {listen} from './http.mjs';
const qr=await listen(createPartner(),Number(process.env.QR_PORT||5091));
const app=createApp({partnerUrl:qr,mode:'demo',origin:process.env.FRONTEND_ORIGIN});
console.log('QR API (локальная модель):',qr);
console.log('PromoPass:',await listen(app,Number(process.env.PORT||5080)));
