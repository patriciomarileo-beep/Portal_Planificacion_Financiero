import { bigQueryQueryUrl, fetchBigQuery, googleAccessToken, runQuery, type BigQueryRowsPayload, type QueryParameter } from "./bigquery";

type JobResult = BigQueryRowsPayload & { jobComplete?: boolean; error?: { message?: string } };

// A successful jobs.query HTTP response can still describe a running write.
// Poll the same job; never resubmit a mutation to wait for its completion.
export async function runCompletedQuery(query: string, parameters: QueryParameter[] = []) {
  let result = await runQuery<JobResult>(query, parameters);
  const job = result.jobReference;
  const deadline = Date.now() + 120_000;
  while (result.jobComplete !== true) {
    if (!job?.jobId || !job.projectId) throw new Error("BigQuery no devolvió el identificador del trabajo pendiente.");
    if (Date.now() >= deadline) throw new Error("No se pudo confirmar el resultado del trabajo BigQuery a tiempo.");
    const url = bigQueryQueryUrl(job.projectId, job.jobId);
    url.searchParams.set("timeoutMs", "10000");
    if (job.location) url.searchParams.set("location", job.location);
    const response = await fetchBigQuery(url, {
      headers: { authorization: `Bearer ${await googleAccessToken()}` },
      signal: AbortSignal.timeout(15_000),
    });
    result = await response.json() as JobResult;
    if (!response.ok || result.error) throw new Error(result.error?.message || "No se pudo confirmar la escritura BigQuery.");
  }
  return result;
}
