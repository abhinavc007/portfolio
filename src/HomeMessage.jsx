import React from 'react';
import './home-message.css';

export const socialUrls = {
  instagram: 'https://www.instagram.com/abhinav_hh_/',
  x: 'https://x.com/im_abhinavee',
  linkedin: 'https://www.linkedin.com/in/abhinav-c-98672632b/',
  github: 'https://github.com/abhinavc007',
};

export default function HomeMessage({ InstagramIcon, LinkedinIcon, GithubIcon }) {
  const socials = [
    { name: 'Instagram', url: socialUrls.instagram, icon: <InstagramIcon width={22} height={22}/> },
    { name: 'X', url: socialUrls.x, icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.4l7.2-8.3L1.8 2h6.5l4.5 6.8L18.9 2zm-1.1 18h1.7L7.4 3.9H5.5L17.8 20z"/></svg> },
    { name: 'LinkedIn', url: socialUrls.linkedin, icon: <LinkedinIcon width={22} height={22}/> },
    { name: 'GitHub', url: socialUrls.github, icon: <GithubIcon width={22} height={22}/> },
  ];

  return <section className="home-message">
    <div className="home-message-social">
      <h2>Connect with me</h2>
      <div className="home-message-social-links">
        {socials.map(({ name, url, icon }) => (
          typeof url === 'string' && /^https?:\/\//i.test(url)
            ? <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={name + ' profile (opens in a new tab)'}>{icon}</a>
            : <span key={name} role="img" aria-label={name + ' profile unavailable'}>{icon}</span>
        ))}
      </div>
    </div>
  </section>;
}
