-- Demo client. Replace TOKEN_HASH with sha256(hex) of the private link token (see README).
INSERT OR REPLACE INTO clients(id,name,slug,token_hash,lang,content) VALUES(
 'demo','Demo Auto Care','demo-auto',
 'TOKEN_HASH','en',
 '{"business_name":"Demo Auto Care","tagline":"Honest repairs, fair prices","about":"Family-run shop serving Dallas since 2008.","announcement":"","phone":"(214) 555-0100","email":"hello@demo-auto.example","address":"123 Main St, Dallas, TX","hours":{"mon":"8-6","tue":"8-6","wed":"8-6","thu":"8-6","fri":"8-6","sat":"9-2","sun":"Closed"},"services":[{"name":"Oil change","price":"$49","desc":"Synthetic oil and filter, 20-point check."},{"name":"Brake service","price":"$159","desc":"Pads, rotors inspection, test drive."}]}');
