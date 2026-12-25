import urllib.request, re, io, zipfile
url='https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2025.html'
page=urllib.request.urlopen(url,timeout=15).read().decode()
file=next(x for x in re.findall('href="([^"]+)"',page) if 'zcta' in x.lower() and '.zip' in x and '2025' in x)
if file.startswith('//'):file='https:'+file
assert file.startswith('https://www2.census.gov/')
print('CENSUS',file)
z=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(file,timeout=45).read()))
for line in z.read(z.namelist()[0]).decode().splitlines():
    parts=re.split(r'[\t|]',line.strip())
    if parts[0].startswith(('75','76')) and 31.9<float(parts[-2])<33.8 and -98.2<float(parts[-1])<-95.7:
        print('ZCTA',parts[0],parts[-2],parts[-1])
