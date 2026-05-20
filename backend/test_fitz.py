import fitz
import sys

def test():
    doc = fitz.open("watermarked.pdf") # let's see if this exists in Desktop/PDFkit
    page = doc[0]
    blocks = page.get_text("dict")["blocks"]
    
    for b in blocks:
        if b['type'] == 0: # text block
            text = ""
            for l in b["lines"]:
                for s in l["spans"]:
                    text += s["text"]
            print(f"Block: bbox={b['bbox']}, text={text[:30]}...")

test()
