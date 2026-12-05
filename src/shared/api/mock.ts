// ponytail: stand-in for an endpoint not wired yet; scripts/check-release.sh fails a production build while any caller remains.
export const mockResponse = async <Data>(data: Data): Promise<Data> => data;
