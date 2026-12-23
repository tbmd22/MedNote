import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

interface FaqItem {
  questionEn: string;
  answerEn: string;
  questionTl: string;
  answerTl: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    questionEn: 'Who is each document for? (Medical Certificate, Fit-to-Work, Lab Request, Lab Result Interpretation)',
    answerEn:
      '• Medical Certificate (₱350): For employees or students needing written documentation for a recent illness (such as fever, flu, cough, headache, or stomach upset) or advised rest days to submit to HR or school.\n• Fit-to-Work Certificate (₱350): For employees returning to work after an illness or absence, or those needing written medical clearance confirming they are ready to resume duties.\n• Lab Request (₱300): For patients needing a General Medicine laboratory or diagnostic test request (such as CBC, Urinalysis, Fecalysis, FBS, HbA1c, Lipid Profile, Creatinine, SGPT/SGOT, Uric Acid, Thyroid Panel, Electrolytes, Chest X-Ray, ECG, or Ultrasound) to bring to a clinic or hospital.\n• Lab Result Interpretation (₱350): For patients who already have laboratory or diagnostic results and want a PRC-licensed physician to review and explain them in a typewritten report — no face-to-face visit and no video call needed.',
    questionTl: 'Para kanino ang bawat dokumento? (Medical Certificate, Fit-to-Work, Lab Request, Lab Result Interpretation)',
    answerTl:
      '• Medical Certificate (₱350): Para sa mga empleyado o estudyante na nangangailangan ng opisyal na patunay dahil sa pagkakasakit (tulad ng lagnat, trangkaso, ubo, sakit ng ulo, o pagsakit ng tiyan) o kailangan ng rest days para sa HR o paaralan.\n• Fit-to-Work Certificate (₱350): Para sa mga manggagawa o empleyado na babalik na sa trabaho matapos gumaling sa sakit, o kailangan ng clearance na ligtas na silang bumalik sa kanilang tungkulin.\n• Lab Request (₱300): Para sa mga pasyenteng kailangan ng General Medicine laboratory o diagnostic request (tulad ng CBC, Urinalysis, Fecalysis, FBS, HbA1c, Lipid Profile, Creatinine, SGPT/SGOT, Uric Acid, Thyroid Panel, Electrolytes, Chest X-Ray, ECG, o Ultrasound) na dadalhin sa laboratoryo o ospital.\n• Lab Result Interpretation (₱350): Para sa mga pasyenteng may resulta na ng lab test at gustong mabasa at maipaliwanag ito sa isang typewritten report ng lisensyadong doktor — walang face-to-face at walang video call o camera na kailangan.',
  },
  {
    questionEn: 'How does Online Lab Result Interpretation work? Is there a video call?',
    answerEn:
      'No video call, no camera, and no face-to-face appointment is required. Simply select "Lab Result Interpretation", upload a clear PDF or photo of your lab results (or type the values in the notes box), add any symptoms or questions, and pay via QR Ph / GCash / Maya. A PRC-licensed physician will review everything and send back a typewritten interpretation report via email and your Download Certificate / Request tab.',
    questionTl: 'Paano gumagana ang Online Lab Result Interpretation? May video call ba?',
    answerTl:
      'Walang video call, walang camera, at walang face-to-face na appointment na kailangan. Piliin lamang ang "Lab Result Interpretation", mag-upload ng malinaw na PDF o litrato ng iyong lab result (o i-type ang mga numero sa notes box), isulat ang iyong sintomas o tanong, at magbayad gamit ang QR Ph / GCash / Maya. Susuriin ito ng lisensyadong doktor at ibabalik sa iyo ang typewritten interpretation report sa email at sa tab na Download Certificate / Request.',
  },
  {
    questionEn: 'Do I need a video call or clinic visit to get any certificate or lab request?',
    answerEn:
      'No. All evaluations on MedNote are 100% written and asynchronous. Simply complete the intake form from your phone, pay via QR Ph / GCash / Maya, and submit your transaction reference number. A PRC-licensed physician (General Medicine) will review your submission in writing.',
    questionTl: 'Kailangan pa ba ng video call o pumunta sa klinika para makakuha ng certificate o lab request?',
    answerTl:
      'Hindi na. Lahat ng evaluation sa MedNote ay 100% nakasulat (written) at online. Sagutan lamang ang form gamit ang iyong cellphone, magbayad gamit ang QR Ph / GCash / Maya, at ilagay ang iyong reference number. Susuriin ng lisensyadong doktor (PRC-licensed) sa General Medicine ang iyong detalye.',
  },
  {
    questionEn: 'How much are the fees for each service?',
    answerEn:
      'Medical Certificate is ₱350, Fit-to-Work Certificate is ₱350, Lab Request (General Medicine) is ₱300, and Lab Result Interpretation (typewritten doctor review) is ₱350. The exact fee updates automatically inside the payment box when you select a service.',
    questionTl: 'Magkano ang bayad sa bawat serbisyo?',
    answerTl:
      'Ang Medical Certificate ay ₱350, ang Fit-to-Work Certificate ay ₱350, ang Lab Request (General Medicine) ay ₱300, at ang Lab Result Interpretation (typewritten review ng doktor) ay ₱350. Awtomatikong nag-a-update ang halaga sa payment box kapag pumili ka ng serbisyo.',
  },
  {
    questionEn: 'How do I receive and download my official signed document or interpretation?',
    answerEn:
      'Once your payment reference is verified and your request is reviewed, your official signed PDF is sent to the email address you provided. You can also download or print your document anytime from the "Download Certificate / Request" tab by entering your Reference ID (MN-XXXXXX).',
    questionTl: 'Paano ko matatanggap at mada-download ang opisyal na pirmadong dokumento o interpretation?',
    answerTl:
      'Kapag na-verify na ang iyong bayad at nasuri na ng doktor ang request, ipapadala ang iyong opisyal na pirmadong PDF sa email na ibinigay mo. Maaari mo rin itong i-download o i-print anumang oras sa tab na "Download Certificate / Request" gamit ang iyong Reference ID (MN-XXXXXX).',
  },
  {
    questionEn: 'Why are physician names and PRC license numbers not shown on this page?',
    answerEn:
      'To protect clinician privacy, attending physician names, PRC license numbers, and signatures are never displayed publicly on the webpage. They appear strictly on your official signed and verified document after physician review.',
    questionTl: 'Bakit hindi nakikita sa page na ito ang pangalan at PRC license number ng doktor?',
    answerTl:
      'Para protektahan ang privacy ng mga doktor, hindi ipinapakita sa publiko ang kanilang pangalan, PRC license number, at pirma sa website. Lalabas lamang ang mga ito sa iyong opisyal na pirmado at beripikadong dokumento matapos ang review.',
  },
  {
    questionEn: 'Can my employer, school, or diagnostic laboratory verify my document?',
    answerEn:
      'Yes. Every issued document carries a unique MedNote Reference ID (MN-XXXXXX) and verification instructions so employers, schools, HR departments, or laboratories can confirm authenticity via the clinic email.',
    questionTl: 'Maaari bang i-verify ng aking employer, paaralan, o laboratoryo ang aking dokumento?',
    answerTl:
      'Oo. Bawat dokumentong inilalabas ay may natatanging MedNote Reference ID (MN-XXXXXX) at verification details upang makumpirma ng HR, employer, paaralan, o laboratoryo ang pagiging totoo nito gamit ang email ng klinika.',
  },
  {
    questionEn: 'Should I send my symptoms, lab results, IDs, or payment screenshots on Facebook Messenger?',
    answerEn:
      'No. In compliance with the Data Privacy Act of 2012 (RA 10173), please do not send symptoms, lab results, government IDs, or payment details through Facebook Messenger. Submit all information only through this secure MedNote portal.',
    questionTl: 'Dapat ko bang ipadala ang aking sintomas, lab results, ID, o payment screenshot sa Facebook Messenger?',
    answerTl:
      'Hindi. Bilang pagsunod sa Data Privacy Act of 2012 (RA 10173), huwag magpadala ng mga sintomas, lab results, valid ID, o detalye ng bayad sa Facebook Messenger. Ipadala lamang ang lahat ng impormasyon sa secure na MedNote form na ito.',
  },
  {
    questionEn: 'What if I am experiencing severe or emergency symptoms?',
    answerEn:
      'MedNote is intended strictly for non-emergency written medical certificates, fit-to-work clearances, General Medicine lab requests, and routine typewritten lab result interpretations. If you have chest pain, difficulty breathing, severe abdominal pain, high persistent fever, or sudden weakness, please proceed immediately to the nearest emergency room.',
    questionTl: 'Paano kung mayroon akong malala o emergency na sintomas?',
    answerTl:
      'Ang MedNote ay para lamang sa mga non-emergency na medical certificate, fit-to-work clearance, General Medicine lab request, at typewritten lab result interpretation. Kung ikaw ay may pananakit ng dibdib, hirap sa paghinga, matinding sakit ng tiyan, mataas na tuloy-tuloy na lagnat, o biglaang panghihina, pumunta agad sa pinakamalapit na emergency room.',
  },
];

export function FaqSection() {
  const [lang, setLang] = useState<'en' | 'tl'>('en');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleIndex = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  const isTagalog = lang === 'tl';

  return (
    <section
      aria-labelledby="faq-heading"
      className="no-print rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff1f3] text-[#d92140]">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="faq-heading" className="text-base sm:text-lg font-bold text-[#181d25]">
              {isTagalog ? 'Mga Madalas Itanong (FAQ)' : 'Frequently Asked Questions'}
            </h2>
            <p className="text-xs text-slate-500">
              {isTagalog
                ? 'Mga mabilisang sagot bago ka magsumite ng request'
                : 'Quick answers before you submit your request'}
            </p>
          </div>
        </div>

        {/* English / Tagalog Language Switcher */}
        <div
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 p-1"
          role="tablist"
          aria-label="FAQ Language"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isTagalog}
            onClick={() => setLang('en')}
            className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
              !isTagalog
                ? 'bg-[#181d25] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#181d25]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isTagalog}
            onClick={() => setLang('tl')}
            className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
              isTagalog
                ? 'bg-[#181d25] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#181d25]'
            }`}
          >
            Tagalog
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          const question = isTagalog ? item.questionTl : item.questionEn;
          const answer = isTagalog ? item.answerTl : item.answerEn;

          return (
            <div key={item.questionEn} className="py-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleIndex(idx)}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#181d25] transition-colors hover:text-[#d92140] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] rounded-lg"
              >
                <span>{question}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#d92140]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div className="pb-3.5 pr-6 text-xs sm:text-[13px] leading-relaxed text-slate-600 whitespace-pre-line">
                  {answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
