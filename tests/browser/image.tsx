/* eslint-disable @next/next/no-img-element */
import type {ImgHTMLAttributes} from 'react';
export default function Image({unoptimized:_unoptimized,alt,...props}:ImgHTMLAttributes<HTMLImageElement>&{unoptimized?:boolean}){void _unoptimized;return <img {...props} alt={alt}/>;}
