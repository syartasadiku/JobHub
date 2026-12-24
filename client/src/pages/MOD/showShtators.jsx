import React, { useState, useEffect } from 'react';

const ShowShtators = () => {
  const [shtator, setshtator] = useState([]);
  const [shtatorref, setshtatorref] = useState([]);

  useEffect(() => {
    const fetchshtator = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtator');
        const data = await response.json();
        setshtator(data);
      } catch (error) {
        console.error('Error fetching shtator:', error);
      }
    };

    const fetchshtatorref = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/shtatorref');
        const data = await response.json();
        setshtatorref(data);
      } catch (error) {
        console.error('Error fetching shtatorref:', error);
      }
    };

    fetchshtator();
    fetchshtatorref();
  }, []);

  return (
    <div>
      <h1>shtator</h1>
      <h1>.................................</h1>
      <ul>
        {shtator.map((shtator) => (
          <li key={shtator.id}>
            {shtator.shtatorFullName} - {shtator.shtatorIsActive ? "Active" : "Inactive"}
          </li>
        ))}
      </ul>
      <h1>.................................</h1>
      <h1>shtatorref</h1>
      <h1>.................................</h1>
      <ul>
        {shtatorref.map((shtatorref) => (
          <li key={shtatorref.id}>
            {shtatorref.ShtatorrefName} - ShtatorrefStartDate: {shtatorref.ShtatorrefStartDate} - (shtator ID: {shtatorref.ShtatorId})
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ShowShtators;
