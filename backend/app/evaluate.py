"""Small reproducible retrieval evaluation. Run: python -m app.evaluate"""
import json, re
from .rag import retrieve, ingest, resources

# Query-to-source expectations are grounded in the supplied six PDFs; adjust after manual review.
CASES=[
 {'q':'What is the premature withdrawal penalty for a fixed deposit?','source':'sample_1.pdf','terms':['1.00%','premature']},
 {'q':'How much extra interest do senior citizens receive on fixed deposits?','source':'sample_1.pdf','terms':['0.50%','senior citizen']},
 {'q':'How long does an eligible failed UPI transaction take to reverse?','source':'sample_2.pdf','terms':['T+2','business days']},
 {'q':'What compensation applies if a failed transaction reversal is delayed?','source':'sample_2.pdf','terms':['100','calendar day']},
 {'q':'What is the foreign currency markup on the FinBase Metal credit card?','source':'sample_3.pdf','terms':['1.00%']},
 {'q':'What is the UPI daily transaction limit on a savings account?','source':'sample_4.pdf','terms':['1,00,000','20']},
 {'q':'What is the minimum monthly net salary for a salaried personal loan applicant?','source':'sample_5.pdf','terms':['25,000']},
 {'q':'Which identity documents are accepted as officially valid documents for KYC?','source':'sample_6.pdf','terms':['Aadhaar','PAN','Passport']},
]
def main():
 c,_=resources()
 if c.count()==0: ingest()
 rows=[]; reciprocal=[]
 for case in CASES:
  hits=retrieve(case['q'],5)
  ranks=[i+1 for i,h in enumerate(hits) if h['metadata']['source']==case['source']]
  rr=1/ranks[0] if ranks else 0; reciprocal.append(rr)
  top=hits[0]['text'].lower() if hits else ''
  term_hit=sum(1 for t in case['terms'] if t.lower() in top)
  rows.append({'question':case['q'],'expected_document':case['source'],'rank':ranks[0] if ranks else None,'reciprocal_rank':rr,'top1_term_coverage':term_hit/len(case['terms'])})
 recall=sum(bool(r['rank']) for r in rows)/len(rows)
 precision=sum(1 for r in rows if r['rank'] is not None and r['rank']<=5)/ (len(rows)*5)
 out={'cases':rows,'metrics':{'expected_document_recall_at_5':recall,'document_precision_at_5':precision,'mrr':sum(reciprocal)/len(reciprocal)},'note':'Retrieval metrics only. Manually assess answer correctness, groundedness, citation accuracy and hallucination rate before submission.'}
 print(json.dumps(out,indent=2));
 with open('evaluation_results.json','w') as f: json.dump(out,f,indent=2)
if __name__=='__main__': main()
