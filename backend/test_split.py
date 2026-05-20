import requests

url = "http://127.0.0.1:8000/api/split"
files = {'file': ('dummy.pdf', b'%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n/Pages 2 0 R\n>>\nendobj\n2 0 obj\n<<\n/Type /Pages\n/Kids [3 0 R]\n/Count 1\n>>\nendobj\n3 0 obj\n<<\n/Type /Page\n/Parent 2 0 R\n/MediaBox [0 0 612 792]\n/Resources <<>>\n>>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<<\n/Size 4\n/Root 1 0 R\n>>\nstartxref\n198\n%%EOF\n', 'application/pdf')}
data = {'pages': '1'}
response = requests.post(url, files=files, data=data)
print(response.status_code)
print(len(response.content))
if response.status_code == 200:
    with open("test_out.pdf", "wb") as f:
        f.write(response.content)
