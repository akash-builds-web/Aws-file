# Saheli AI: AWS par live karne ke steps

**App hamesha calculator se khulta hai. Pehli baar: `1234` likh kar `=` dabayein, phir apne PIN set karein.** Ye line judges ke liye article me bhi likhi hai.

Deadline: aaj 25 Dec, 11:59 PM IST. Koshish karein ki 8 baje tak sab ho jaye.
AWS services: Amplify Hosting, Lambda, DynamoDB, SNS (family ko email), EventBridge Scheduler (Pehra timer).

## 0. AWS account
https://aws.amazon.com par account banayein / login karein (card ya payment verification lag sakta hai, isliye sabse pehle ye karein).
Console ke upar region: **Asia Pacific (Mumbai) ap-south-1**. Billing > Budgets me ek chhota budget alert laga dein.

Agar Lambda wala hissa atak jaye: seedha step 4 karein. Website Amplify par chalegi (challenge ki "ek AWS service" wali shart poori), sirf live tracking link nahi banega. Us case me article se Lambda, DynamoDB, SNS aur Scheduler wala hissa (Pehra, Muhar, reports) hata dein.

## 1. DynamoDB table
DynamoDB > Create table
- Table name: `saheli-live`
- Partition key: `id` (String)
- Baaki default > Create
Table banne ke baad: Additional settings > Time to Live > Turn on > attribute name `ttl`.

## 2. Lambda function
Lambda > Create function > Author from scratch
- Name: `saheli-live`, Runtime: latest Node.js
- Create. Code editor me `index.mjs` ka sara code hata kar is package wala `index.mjs` paste karein > **Deploy**.

Permission: Configuration > Permissions > role name par click > Add permissions > Create inline policy > JSON:

```json
{"Version":"2012-10-17","Statement":[
{"Effect":"Allow","Action":["dynamodb:GetItem","dynamodb:PutItem","dynamodb:UpdateItem","dynamodb:DeleteItem","dynamodb:Scan"],"Resource":"arn:aws:dynamodb:ap-south-1:*:table/saheli-live"},
{"Effect":"Allow","Action":"sns:Publish","Resource":"arn:aws:sns:ap-south-1:*:saheli-alerts"}]}
```
Policy name `saheli-table` > Create.
Lambda > Configuration > General configuration > Timeout: **30 sec**.

## 2B. AWS Pehra (family email)
1. SNS > Topics > Create topic > **Standard**, naam `saheli-alerts`. Topic ARN copy karein.
2. Us topic me Create subscription > Protocol **Email** > family member ka email. Unke inbox (spam bhi) me **Confirm subscription** dabwayein. Bina confirm ke koi email nahi jayega.
3. Lambda > Configuration > Environment variables:
   - `TOPIC_ARN` = copy kiya hua ARN
   - `PEHRA_CODE` = apna lamba secret code (12+ characters). Yahi app ke "Aur" tab me daalna hai. Article ya form me mat likhein.
4. EventBridge > Scheduler > Create schedule > Recurring > Rate-based: **1 minutes**, Flexible window: Off > Target: **AWS Lambda Invoke** > `saheli-live` > baaki default (naya role) > Create.

Note: is prototype me ek hi family list hai. Jiske paas Pehra code hai, uska alert isi topic ke emails par jayega.

## 2C. AI Saheli (Bedrock + Translate) — ye optional hai, sabse aakhir me karein
1. Lambda role ki inline policy (`saheli-table`) me `Statement` list ke andar ye jodein:
```json
{"Effect":"Allow","Action":"translate:TranslateText","Resource":"*"},
{"Effect":"Allow","Action":"bedrock:InvokeModel","Resource":["arn:aws:bedrock:*:*:inference-profile/*amazon.nova*","arn:aws:bedrock:*::foundation-model/amazon.nova*","arn:aws:bedrock:::foundation-model/amazon.nova*"]}
```
(Pehle wale aakhri `}` ke baad comma lagana na bhoolein.)
2. Model: code `global.amazon.nova-2-lite-v1:0` use karta hai (Mumbai se global inference, yaani text India ke bahar process ho sakta hai). Na chale to Environment variable `MODEL_ID` = `apac.amazon.nova-lite-v1:0`.
3. Test: app me Cyber > AI Saheli > sawaal poochhein. Error aaye to Lambda > Monitor > CloudWatch logs me error ka naam dekhein.
4. Ek din me 200 AI sawaal ki limit hai (`AI_DAILY_LIMIT` se badal sakte hain).

## 2D. Auto SMS, Login, AI photo, bhasha — sab optional
**Auto SMS (SNS)**
1. SNS > Text messaging (SMS) > Sandbox destination phone numbers > Add: `+91XXXXXXXXXX`, OTP se verify karein. Naya account sandbox me hota hai, sirf verified number par SMS jayega.
2. Lambda env variable `FAMILY_PHONES` = `+91XXXXXXXXXX` (ek se zyada ho to comma).
3. Inline policy me SNS publish ke liye phone SMS allow karein:
```json
{"Effect":"Allow","Action":"sns:Publish","NotResource":"arn:aws:sns:*:*:*"}
```
India me SMS random sender ID se aata hai, paise lagte hain, aur kabhi deri ya fail ho sakta hai.

**Login (Cognito)**
1. Cognito > Create user pool > Application type: **Single-page application** (bina client secret), sign-in: **Email**, self sign-up on.
2. App client > Edit > Authentication flows me **ALLOW_USER_PASSWORD_AUTH** on karein.
3. Client ID ko `config.js` ke `clientId` me daalein, aur Lambda env variable `CLIENT_ID` me bhi.

**AI photo aur bhasha:** step 2C wala Bedrock hi use hota hai, alag setup nahi.

## 3. Function URL
Lambda > Configuration > Function URL > Create
- Auth type: **NONE**
- "Configure CORS" **band** rakhein (CORS code me hai; dono on karne se error aata hai)
Save karke URL copy karein. Ise `config.js` me daalein:

```js
window.SAHELI_API = "https://xxxx.lambda-url.ap-south-1.on.aws/";
```
Test: URL ko browser me kholein. `{"error":"bad id"}` aaye to sahi hai.
403 aaye to Configuration > Permissions > Resource-based policy me `lambda:InvokeFunctionUrl` aur `lambda:InvokeFunction` dono public hone chahiye.

## 4. Amplify par website
1. `website` folder me saari files rakhein, `config.js` me Function URL daalein.
2. `website` folder ko drag-drop karein (upload fail ho to andar ki files ko zip karein).
3. Amplify > Create new app > Deploy without Git > Drag and drop > zip chunein > Save and deploy.
4. Jo `https://....amplifyapp.com` link mile, wahi aapka live project URL hai.

## 5. Phone par test (zaroori)
- [ ] PIN set karein, ek contact jodein (apna dusra number)
- [ ] SOS > SMS / WhatsApp bhejein
- [ ] Dusre phone par Live link khulta hai aur "SOS chalu hai" dikhta hai
- [ ] Calculator me Duress PIN, phir dusre phone par "MAJBOORI ALERT"
- [ ] Recording aur SOS photo vault me dikhte hain, "AWS Muhar" lagti hai
- [ ] Pehra code save karke: safar 2 minute ka, "Pahunch gayi" na dabayein, 3-4 minute me email aata hai
- [ ] Phir se safar 2 minute ka, internet band kar dein: email phir bhi aata hai
- [ ] SOS par email aata hai
- [ ] Map khulta hai, report judti hai, manzil tap karne par raasta banta hai
- [ ] Internet band karke app dobara khulta hai
Note: judges pehli baar kholenge to unhe PIN set karne ki screen dikhegi.

## 6. Article aur form
1. https://builder.aws.com par Builder ID banayein, **alias** chunein.
2. Upar `+` > Create article > `ARTICLE.md` ka text paste karein, apne link aur screenshots daalein > Publish.
3. Article aur website dono incognito window me khol kar dekhein.
4. Form: https://forms.gle/yo2ZNy8Qcm9PMBi8A (alias, live URL, article URL)
