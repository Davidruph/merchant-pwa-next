import type {MerchantData} from '../../src/lib/domain/types';
const businessId='00000000-0000-4000-8000-000000000001';
export const actor='00000000-0000-4000-8000-000000000002';
export const fixture:MerchantData={business:{id:businessId,name:'Test Shop',phone:'+2348012345678',sells:'Clothes'},userId:actor,email:'david@example.com',role:'owner',view:'home',page:1,count:0,query:'',status:'all',analytics:null,businesses:[],pendingInvitations:[],attentionOrders:[],orders:[],customers:[],order:null,customer:null,expenses:[],paymentHistory:[],payments:[],notifications:[],members:[{user_id:actor,role:'owner',name:'David'}],invitations:[],preferences:{notifications:true,payment_alerts:true,order_updates:true,timezone:'Africa/Lagos'},stats:{revenue:0,paid_count:0,order_count:0,simulated_total:0},audit:[]};
export function read():MerchantData{return JSON.parse(localStorage.getItem('test-business')??JSON.stringify(fixture));}
export function write(data:MerchantData){localStorage.setItem('test-business',JSON.stringify(data));window.dispatchEvent(new Event('test-data'));}
