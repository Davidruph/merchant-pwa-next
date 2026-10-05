export type Batch={retryable_rows?:number;id:string;filename:string;source:string;status:string;stage:string;total_rows:number;processed_rows:number;successful_rows:number;failed_rows:number;warning_rows:number;error_message:string|null;headers:string[];mapping:Record<string,string>};
export type ImportRow={id:string;row_number:number;status:string;errors:string[];warnings:string[];order_id:string|null;raw_data:Record<string,string>[];normalized_data:{order:{customer:{name:string};items:{description:string;quantity:number;unit_price_kobo:number}[]};state:string;payment_type:string}|null};
export type Rider={user_id:string;name:string;delivery_phone:string;delivery_states:string[];delivery_active?:boolean};
export type DispatchOrder={id:string;number:number;revision:number;status:string;collection_type:string|null;delivery_state:string;delivery_area:string;address:string;total_kobo:number;received_kobo:number;credit_allowed:boolean;customers:{name:string};fulfilments:{id:string;version:number;assigned_to:string|null;delivery_status:string}[]};
export type Summary={statuses:{status:string;count:number}[];states:{state:string;count:number}[];riders:{user_id:string;name:string;workload:number;collected:number;remitted:number;adjustments:number}[]};
export type Collection={id:string;order_id:string;rider_id:string;amount_kobo:number;expected_kobo:number;note:string;created_at:string};
export type Remittance={id:string;rider_id:string;amount_kobo:number;method:string;reference:string|null;verified_at:string|null;recorded_at:string};
export type RiderDelivery={id:string;version:number;delivery_status:string;number:number;address:string;delivery_notes:string;collection_type:string;expected_kobo:number;name:string;phone:string;items:{description:string;quantity:number}[]};

export type RiderHistory={rows:(RiderDelivery&{completed_at?:string})[];count:number};
