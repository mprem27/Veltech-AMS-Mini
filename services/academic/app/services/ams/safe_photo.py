"""Read a bounded raster photo from the authenticated AMS origin only."""
import base64
import time
from urllib.parse import urljoin,urlsplit
MAX_PHOTO_BYTES=2_000_000

def image_mime(data):
    if data.startswith(b'\xff\xd8\xff'):return 'image/jpeg'
    if data.startswith(b'\x89PNG\r\n\x1a\n'):return 'image/png'
    if data.startswith((b'GIF87a',b'GIF89a')):return 'image/gif'
    if len(data)>=12 and data[:4]==b'RIFF' and data[8:12]==b'WEBP':return 'image/webp'
    return None

def _photo_url(url,base='https://ams.veltech.edu.in/Default.aspx'):
    absolute=urljoin(base,str(url));parts=urlsplit(absolute)
    if parts.scheme!='https' or parts.hostname!='ams.veltech.edu.in' or parts.port not in (None,443) or parts.username or parts.password or '\\' in absolute:return None
    return parts._replace(fragment='').geturl()

async def fetch_source_photo(client,url,*,cache=None):
    try:
        if isinstance(url,str) and url.startswith('data:image/'):
            header,encoded=url.split(',',1)
            if header not in {'data:image/jpeg;base64','data:image/png;base64','data:image/gif;base64','data:image/webp;base64'} or len(encoded)>2_666_672:return None
            data=base64.b64decode(encoded,validate=True);mime=image_mime(data)
            return url if len(data)<=MAX_PHOTO_BYTES and header=='data:'+str(mime)+';base64' else None
        absolute=_photo_url(url)
        if not absolute:return None
        cached=cache.get(absolute) if isinstance(cache,dict) else None
        if cached and cached['expires']>time.monotonic():return cached['data']
        original=absolute
        for redirect in range(3):
            async with client.stream('GET',absolute,follow_redirects=False,timeout=10,headers={'Referer':'https://ams.veltech.edu.in/Default.aspx'}) as response:
                if response.status_code in {301,302,303,307,308}:
                    target=_photo_url(response.headers.get('location',''),absolute)
                    if not target or target==absolute or '/login' in urlsplit(target).path.lower():return None
                    absolute=target;continue
                if response.status_code!=200:return None
                length=response.headers.get('content-length','0')
                if length.isdigit() and int(length)>MAX_PHOTO_BYTES:return None
                data=bytearray()
                async for chunk in response.aiter_bytes():
                    if len(data)+len(chunk)>MAX_PHOTO_BYTES:return None
                    data.extend(chunk)
                mime=image_mime(data)
                if not mime:return None
                value='data:'+mime+';base64,'+base64.b64encode(data).decode('ascii')
                if isinstance(cache,dict):cache.clear();cache[original]={'expires':time.monotonic()+300,'data':value}
                return value
    except Exception:return None
