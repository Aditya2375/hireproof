/* Three letters to try. Each one is a pattern the I4C advisory describes,
 * written out so the checks have something real to look at.
 * The company details are invented; the domains are real, so the lookups
 * return real records. */
(function (root) {
  'use strict';

  var samples = [
    {
      id: 'lookalike',
      label: 'The lookalike',
      note: 'A big name on the letterhead, a domain one word away from the real one, and a fee.',
      text: [
        'Infosys Limited',
        'Electronics City, Hosur Road, Bengaluru, Karnataka 560100',
        'CIN: L85110KA1981PLC013115',
        '',
        '15 January 2027',
        '',
        'Dear Candidate,',
        '',
        'We are pleased to offer you the position of Systems Engineer at Infosys Limited, Bengaluru, on the terms below.',
        '',
        'Designation: Systems Engineer',
        'Location: Bengaluru',
        'Annual compensation: Rs 4,20,000',
        'Date of joining: 1 March 2027',
        '',
        'Before onboarding you are required to complete the training registration. A refundable training deposit of Rs 4,500 is payable to hr.infosys@ybl within 48 hours of this letter. The deposit is refunded with your first salary.',
        '',
        'Send your acceptance and the payment reference to careers@infosyscareers.com. Our portal is at www.infosys.com.',
        '',
        'For Infosys Limited',
        'R. Menon, Talent Acquisition'
      ].join('\n')
    },
    {
      id: 'real',
      label: 'The real domain',
      note: 'The same company, mailed from its own domain, with nothing asked for up front.',
      text: [
        'Infosys Limited',
        'Electronics City, Hosur Road, Bengaluru, Karnataka 560100',
        'CIN: L85110KA1981PLC013115',
        '',
        '15 January 2027',
        '',
        'Dear Candidate,',
        '',
        'We are pleased to offer you the position of Systems Engineer at Infosys Limited, Bengaluru, on the terms below.',
        '',
        'Designation: Systems Engineer',
        'Location: Bengaluru',
        'Annual compensation: Rs 4,20,000',
        'Date of joining: 1 March 2027',
        '',
        'There is no fee at any stage of this process. If anyone asks you for a payment in our name, write to us at careers@infosys.com and tell us.',
        '',
        'Our portal is at www.infosys.com.',
        '',
        'For Infosys Limited',
        'R. Menon, Talent Acquisition'
      ].join('\n')
    },
    {
      id: 'freemail',
      label: 'The free mailbox',
      note: 'No registration number anywhere, a Gmail address doing the hiring, and a deposit to a personal handle.',
      text: [
        'Aarav Talent Partners Pvt Ltd',
        'Andheri East, Mumbai, Maharashtra 400069',
        '',
        '22 January 2027',
        '',
        'Dear Candidate,',
        '',
        'We are hiring for our client, a leading IT services company in Pune. You have been shortlisted for the role of Associate Software Engineer on the basis of your resume.',
        '',
        'Annual compensation: Rs 3,60,000',
        'Date of joining: 10 February 2027',
        '',
        'A security deposit of Rs 2,000 is required to confirm your seat. Pay to aarav.hr@paytm and send the screenshot to this email. The deposit is refunded after 90 days.',
        '',
        'Reply to aaravtalentpartners@gmail.com with your documents.',
        '',
        'Regards,',
        'Aarav Sharma, Senior Recruiter'
      ].join('\n')
    }
  ];

  root.HPSAMPLES = samples;
})(typeof self !== 'undefined' ? self : this);
