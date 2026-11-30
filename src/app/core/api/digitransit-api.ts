import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

interface GraphQlResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

// Point d'entrée unique vers l'API GraphQL de routage Digitransit (HSL).
// Les services métier lui passent une requête GraphQL et reçoivent directement `data`.
@Service()
export class DigitransitApi {
  private readonly http = inject(HttpClient);
  private readonly url = environment.digitransitApiUrl;

  query<T>(query: string, variables: Record<string, unknown> = {}): Observable<T> {
    return this.http.post<GraphQlResponse<T>>(this.url, { query, variables }).pipe(
      map((response) => {
        // GraphQL répond 200 même en cas d'erreur : on la transforme en erreur RxJS
        if (response.errors?.length || !response.data) {
          throw new Error(response.errors?.[0]?.message ?? 'Empty response from Digitransit API');
        }
        return response.data;
      })
    );
  }
}
