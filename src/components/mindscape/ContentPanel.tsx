import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, Disc3, Image, X, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { sections, notebookPages, type Section } from '@/content/room';
import { about } from '@/content/about';
import { projects } from '@/content/projects';
import { education } from '@/content/education';
import { experience } from '@/content/experience';
import { research } from '@/content/research';
import { skills } from '@/content/skills';
import { balcony } from '@/content/balcony';
import { books } from '@/content/books';
import { music } from '@/content/music';
import { artwork } from '@/content/artwork';
import { posters } from '@/content/posters';
import { existingImage, galleryFolders, imagesIn, portraitImage } from '@/content/media';
import { SafeImage } from './SafeImage';
import { SocialLinks } from './SocialLinks';
const source={about,projects,education,experience,research,skills,balcony};
function TextContent({id}:{id:keyof typeof source}){
 const lines=source[id].text.split('\n').filter(l=>l.trim()&&!l.includes('[PLACEHOLDER]')&&!/^(Do not|Do NOT|Certificate image|Only |Use as |Category\s|Hometown|Memories|What I miss|Photos)/.test(l));
 return <>{lines.map((line,i)=>{
 const urls=line.match(/https:\/\/[^\s·]+/g);
 if(urls)return <div className="content-block" key={i}>{urls.map(url=><a key={url} href={url} target="_blank" rel="noreferrer">{url.includes('ieee')?'Read on IEEE Xplore':url.includes('linkedin')?'LinkedIn':'View on GitHub'}<ArrowUpRight size={13}/></a>)}</div>;
 const heading=/^(Project \d|Master of |B.Tech|Business Development|Systems Engineer|Frontend Developer|Name:)/.test(line);
 return <div className="content-block" key={i}>{heading?<h3>{line.replace(/^Project \d: |Name: /,'')}</h3>:<p className={/^(Tech:|Tools:)/.test(line)?'tech':''}>{line.replace(/^Background text: /,'').replace(/§16\.\d+/g,'').replace(/\(see .*?\)/g,'')}</p>}</div>;
 })}{id==='projects'&&[1,2].map(n=><div className="placeholder-page" key={n}><Plus size={20}/><p>The next idea goes here.</p><small>Coming soon</small></div>)}</>;
}
function FolderGallery({folder,title}:{folder:string;title:string}){const images=imagesIn(folder);if(!images.length)return null;return <div className="panel-gallery">{images.map((src,i)=><SafeImage key={src} src={src} alt={`${title}, image ${i+1}`} fit="cover" ratio="4 / 3"/>)}</div>;}
export default function ContentPanel({id,onClose,initialIndex=0}:{id:Section;onClose:()=>void;initialIndex?:number}){const section=sections.find(s=>s.id===id);const [page,setPage]=useState(initialIndex);useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[onClose]);
 const collections={books,music,artwork,posters};const collection=id in collections?collections[id as keyof typeof collections]:null;const item=collection?.[page];const placeholderMessage=id==='books'?'A book I love goes here. Still choosing.':id==='music'?'Track coming soon':id==='artwork'?'A little space for something I make.':'Still choosing what goes here.';
 return <div className="panel-shade" onClick={onClose}><section className="content-panel" role="dialog" aria-modal="true" aria-label={section?.title} onClick={e=>e.stopPropagation()}><header className="panel-header"><Button variant="ghost" onClick={onClose}><ArrowLeft/>Back to the room</Button><Button variant="ghost" size="icon" aria-label="Close panel" onClick={onClose}><X/></Button></header><div className="panel-body"><span className="eyebrow">{section?.object}</span><h2>{section?.title}</h2><p className="panel-description">{section?.description}</p>{id==='about'&&<SafeImage src={portraitImage()} alt="Portrait of Nanda Kishor Sajeev" fit="cover" ratio="4 / 5" className="panel-portrait" eager fallback={<div className="safe-image safe-image-missing panel-portrait" style={{aspectRatio:'4 / 5'}}><span>Portrait coming soon</span></div>}/>}{id==='about'&&<SocialLinks variant="list" className="panel-social"/>}{id in galleryFolders&&<FolderGallery folder={galleryFolders[id as keyof typeof galleryFolders]} title={section?.title??id}/>}{id in source&&<TextContent id={id as keyof typeof source}/>}{id==='notebook'&&<><div className="notebook-paper"><small>PAGE {page+1} / 10</small><h3>{notebookPages[page]?.[0]}</h3><p>{notebookPages[page]?.[1]}</p></div><div className="item-picker"><Button variant="outline" size="icon" aria-label="Previous page" disabled={page===0} onClick={()=>setPage(page-1)}><ChevronLeft/></Button><Button variant="outline" size="icon" aria-label="Next page" disabled={page===9} onClick={()=>setPage(page+1)}><ChevronRight/></Button></div></>}{collection&&<><div className="item-picker">{collection.map((_,i)=><Button key={i} variant={page===i?'default':'outline'} onClick={()=>setPage(i)} aria-label={`Select ${id} ${i+1}`}>{id==='music'?<Disc3 size={14}/>:id==='books'?<BookOpen size={14}/>:<Image size={14}/>} {i+1}</Button>)}</div>{item&&'image' in item&&existingImage(item.image)?<><SafeImage src={item.image} alt={item.title||`${section?.title} ${page+1}`} ratio="3 / 4" className="panel-feature-image" eager/>{item.title&&<h3 className="panel-item-title">{item.title}</h3>}</>:<div className="placeholder-page">{id==='books'?<BookOpen size={30}/>:id==='music'?<Disc3 size={30}/>:<Image size={30}/>}<p>{item?.title||placeholderMessage}</p></div>}{id==='posters'&&item&&'type' in item&&item.title&&<div className="content-block"><span className="eyebrow">{item.type}</span>{item.description&&<p>{item.description}</p>}{item.whyItMatters&&<><h3>Why it matters</h3><p>{item.whyItMatters}</p></>}</div>}{item?.title&&'author' in item&&<p>{item.author}</p>}{item?.title&&'artist' in item&&<p>{item.artist}</p>}{item?.title&&'externalUrl' in item&&item.externalUrl&&<a href={item.externalUrl} target="_blank" rel="noreferrer">Listen externally</a>}</>}{id==='about'&&<Button variant="outline" disabled title="Résumé coming soon">Résumé coming soon</Button>}{import.meta.env.DEV&&<details className="dev-report"><summary>Owner content checklist</summary><p>src/content/{id}.ts — replace empty fields and marked personal placeholders. See CONTENT_GUIDE.md for the full checklist.</p></details>}</div></section></div>;
}
