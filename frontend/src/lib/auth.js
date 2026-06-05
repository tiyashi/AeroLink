export const getToken = ()    => localStorage.getItem('token');
export const getUser  = ()    => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } };
export const isLoggedIn= ()   => !!getToken();
export const setSession= (token, user) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};
export const clearSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};
