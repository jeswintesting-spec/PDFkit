import fitz

doc = fitz.open()
page = doc.new_page()
page.insert_text((50, 50), "Hello world, this is a test.", fontname="helv", fontsize=16)

# redact "world"
rect = fitz.Rect(90, 35, 140, 55) # approximate
page.add_redact_annot(rect, text="universe", fontname="helv", fontsize=16, text_color=(1, 0, 0), fill=(1, 1, 1))
page.apply_redactions()

doc.save("test_redact.pdf")
