import { getToken, isAuthenticated } from './auth';
import { createError } from './error';
import { getEnvVar } from 'envVar';

type HttpRequestBody =
  | string
  | FormData
  | URLSearchParams
  | Blob
  | File
  | ArrayBuffer
  | ArrayBufferView;

const get = <TResponse>(endpoint: string): Promise<TResponse> => makeRequest(endpoint, 'get');

const put = <TResponse>(
  endpoint: string,
  body: Object = '',
  headers = new Headers(),
): Promise<TResponse> =>
  makeRequest(endpoint, 'put', JSON.stringify(body), setContentTypeJSON(headers));

/**
 * Post image data to the API
 * @param endpoint url of the endpoint to post the image to
 * @param imageData base64 encoded data URI of the image to post
 * @param headers HTTP headers to include in the request
 * @returns Response from the server
 */
const postImage = <TResponse>(
  endpoint: string,
  imageData: string,
  headers?: Headers,
): Promise<TResponse> => {
  const blob = dataURItoBlob(imageData);
  const fileType = blob.type.replace('image/', '');
  const imageDataForm = new FormData();
  imageDataForm.append('image', blob, `image.${fileType}`);
  return makeRequest(endpoint, 'post', imageDataForm, headers);
};

const post = <TResponse>(
  endpoint: string,
  body: Object = '',
  headers = new Headers(),
): Promise<TResponse> =>
  makeRequest(endpoint, 'post', JSON.stringify(body), setContentTypeJSON(headers));

// PATCH is required to be in all caps.  http services automatically capitalizes headers for post,put,get,del... but not patch.
const patch = <TResponse>(
  endpoint: string,
  body: Object = '',
  headers = new Headers(),
): Promise<TResponse> =>
  makeRequest(endpoint, 'PATCH', JSON.stringify(body), setContentTypeJSON(headers));

const del = <TResponse>(
  endpoint: string,
  body: Object = '',
  headers = new Headers(),
): Promise<TResponse> =>
  makeRequest(endpoint, 'delete', JSON.stringify(body), setContentTypeJSON(headers));

const apiBaseURL = getEnvVar('PROD') === 'development' ? '/' : getEnvVar('VITE_API_URL')!;

/**
 * Make a request to the API
 * @param endpoint API endpoint to request, a URL relative to API base URL, ex: `activity/023487` (no leading slash)
 * @param method HTTP method to use
 * @param body Body of the request
 * @param headers Options to put in the Header
 * @returns The parsed response to the request
 */
const makeRequest = async <TResponse>(
  endpoint: string,
  method: string,
  body?: HttpRequestBody,
  headers?: Headers,
): Promise<TResponse> => {
  console.log(`${method} request to endpoint ${endpoint}`);
  const response = await fetch(`${apiBaseURL}api/${endpoint}`, {
    method,
    body,
    headers: await handleAuthHeader(headers ?? new Headers()),
  });
  return parseResponse(response);
};

/**
 * Parse an HTTP response
 * @param res the response to parse
 * @returns Resolves with the response body; Rejects on a non-2xx response code
 */
export const parseResponse = async <TResponse>(res: Response): Promise<TResponse> => {
  try {
    const json = await res.text();

    // Error responses may carry a plain-text message (e.g. a 409 explaining why a
    // request conflicts); surface that text instead of a JSON parse error.
    if (!res.ok && json.length) {
      try {
        JSON.parse(json);
      } catch {
        return Promise.reject(createError(new Error(json), res));
      }
    }

    const data: TResponse = json.length ? JSON.parse(json) : {};

    // Throw error when response status code is bad
    if (!res.ok) {
      // The API sends error messages as JSON strings (e.g. Conflict("msg") -> "msg").
      // createError only reads `.message`, so wrap the string to keep the server's message
      // for 401/404/409. Other statuses still reject with the raw string, as before.
      if (typeof data === 'string' && [401, 404, 409].includes(res.status)) {
        return Promise.reject(createError(new Error(data), res));
      }
      // @ts-ignore
      return Promise.reject(createError(data, res));
    }

    return data;
  } catch (err) {
    // Handle error if response body is not valid JSON
    return Promise.reject(err instanceof Error ? createError(err, res) : err);
  }
};

const handleAuthHeader = async (headers: Headers): Promise<Headers> => {
  if (isAuthenticated()) {
    console.log('Getting token');
    const token = await getToken();
    headers.append('Authorization', `Bearer ${token}`);
  }
  return headers;
};

const setContentTypeJSON = (headers: Headers) => {
  headers.append('Content-Type', 'application/json');
  return headers;
};

const dataURItoBlob = (dataURI: string) => {
  // convert base64/URLEncoded data component to raw binary data held in a string
  let byteString;
  if (dataURI.split(',')[0].indexOf('base64') >= 0) byteString = atob(dataURI.split(',')[1]);
  // this may be unused. Can't find a place where this else is called.
  else byteString = decodeURIComponent(dataURI.split(',')[1]);

  // separate out the mime component
  let mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0];

  // write the bytes of the string to a typed array
  let ia = new Uint8Array(byteString.length);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }

  return new Blob([ia], { type: mimeString });
};

type QueryStringPrimitive = string | number | boolean;
type QueryStringSerializable = QueryStringPrimitive | Array<QueryStringPrimitive> | undefined;

/**
 * Convert an object into a URL query string.
 * @param queryParams Object containing params to be serialized into a URL query string
 * @returns URL query string of the form `'?key1=value1&key2=value2'`, or an empty string if `queryParams` is `undefined`.
 */
const toQueryString = (
  queryParams?: Record<string | number | symbol, QueryStringSerializable>,
): string => {
  if (!queryParams) return '';

  // Instantiate new empty `URLSearchParams` object
  // Note: we cannot use the `new URLSearchParams(obj: Object)` constructor because it only supports
  // string values in the passed-in object.
  const urlSearchParams = new URLSearchParams();

  // Add each property of `queryParams` object to the `urlSearchParams`
  Object.entries(queryParams).forEach(([key, value]) => {
    // Do not serialize `undefined` values
    if (value === undefined) {
      return;
    }

    if (Array.isArray(value)) {
      // If `value` is an array, append each element of the array to the searchParams
      // This is *most* standard way of encoding arrays in a query string, and the only way
      // that the browser-native URLSearchParams API supports
      value.forEach((value) => urlSearchParams.append(key, value.toString()));
    } else {
      // For all primitive values, append them directly
      urlSearchParams.append(key, value.toString());
    }
  });

  const queryString = urlSearchParams.toString();

  return queryString ? `?${queryString}` : '';
};

const httpUtils = {
  del,
  get,
  patch,
  post,
  postImage,
  put,
  toQueryString,
};

export default httpUtils;
