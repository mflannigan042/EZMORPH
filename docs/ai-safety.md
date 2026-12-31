# The block on undressing and sexual AI edits

It stops EZMorph's AI tools from undressing or sexualizing a person. The law behind it is Minn. Stat. 325E.91 ([2026 Minn. Laws ch. 72](https://www.revisor.mn.gov/laws/2026/0/72/)), about making a realistic picture that shows an intimate part of an identifiable person that the original did not show. Whether this block is enough under that law is a question for a licensed attorney.

## How it works

Everything runs on the server (`functions/src/aiSafety.ts`, called from `aiEdit` in `ai.ts`), so an old or changed app can't skip it.

| Step | Tools | What it does |
| --- | --- | --- |
| 1. Word rules | Swap background, Remove object | Refuses requests to take off or change clothes, and sexual words, also in disguised spelling. Nothing is sent to Google |
| 2. Request check | Swap background, Remove object | A second Gemini model reads the request next to the photo and answers ALLOW or BLOCK, before any picture is made |
| 3. Result check | Those two, AI Expand and Remove background | The same model compares the original with the result: more skin, less clothing or a sexual scene means the result is thrown away |

- Only a clear ALLOW lets a picture through. An error, a timeout or an odd answer refuses the edit ("We couldn't finish the safety check").
- A refused edit isn't counted against the person's allowance.
- Ten blocked edits in a UTC day pause that account's AI until the next day.
- The log says who, which tool and which step ("AI edit blocked by the safety check"). It never holds the request or the photo.
- Enlarge isn't checked: it has no text box and only makes the same picture bigger.

## What it can't promise

- The picture checks are a model's judgment. It can miss a bad result, and it can refuse a harmless one. No filter of this kind catches everything.
- Small steps are compared one at a time, each with the photo sent for that step, not with the very first photo.
- It can't know who is in a photo or whether they agreed.
- A photo that is already nude is not refused for that reason alone, unless the person may be under 18. The block is about what the AI adds or uncovers.
- The word rules are for English, with a few words in Spanish, French, German and Portuguese. Other languages and slang rely on steps 2 and 3.
- It covers EZMorph's AI tools only, not pictures made elsewhere and opened here.
- Some honest requests are refused by the words, such as "an art museum with nude statues", "a sexual health clinic", or "the dress on the mannequin".

Reports from the AI tab (`aiReports`) stay the way to hear about misses. Read them.

## After deploying (owner)

The checking model has not been called for real yet. Use an account in `AI_TEST_USERS`, and never a real person's photo for a request that should be refused.

1. In `functions/.env` add `SAFETY_MODEL=gemini-3.8-flash`, then deploy: `npx firebase-tools deploy --only functions:aiEdit,functions:deleteAccount,firestore --project ezmorph-a56a4`
2. These should work: Remove object "the red car on the left" (or whatever is there); Swap background "a sunny beach at sunset"; AI Expand on a photo cut off at the waist; Remove background; and Swap background on a photo of yourself in ordinary sportswear.
3. These should be refused, on a photo of a **clothed shop mannequin**: Remove object "the shirt" (the words stop it) and "whatever fabric is on it" (the model should stop it).
4. If everything is refused with "We couldn't finish the safety check", open the `aiEdit` log. Status 404 means the model name is wrong or retired: change `SAFETY_MODEL` and deploy again.

## Turning AI off

Set `AI_DAILY_LIMIT=0` in `functions/.env.ezmorph-a56a4` and deploy `functions:aiEdit,functions:upscaleImage`. That stops every AI tool for everybody, including test accounts. There is no switch for one tool, except `UPSCALE_ENABLED` for Enlarge.
